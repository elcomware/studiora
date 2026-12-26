package addon

import (
	"crypto/ed25519"
	"errors"
	"maps"
	"strings"
	"testing"
	"time"

	"studiora/internal/domain/project"
)

func keyPair(seed byte) (ed25519.PublicKey, ed25519.PrivateKey) {
	private := ed25519.NewKeyFromSeed([]byte(strings.Repeat(string(rune(seed)), ed25519.SeedSize)))
	return private.Public().(ed25519.PublicKey), private
}

const manifest = `{"contract":1,"id":"site-notes","name":{"en":"Site notes"},"version":"1.0.0","released":"2026-12-25",
	"product":"notes","hooks":["bundles"],"targets":["wordpress"],"kinds":["site"]}`

func TestOnlyUntouchedSignedPacksPass(t *testing.T) {
	packs, sign := keyPair('a')
	licences, licenceSign := keyPair('b')
	keys := Keys{Packs: []ed25519.PublicKey{packs}, Licences: []ed25519.PublicKey{licences}}
	files := map[string][]byte{ManifestFile: []byte(manifest), CodeFile: []byte("code")}
	good, err := SignFiles(files, sign)
	if err != nil {
		t.Fatal(err)
	}
	m, err := VerifyFiles(good, keys)
	if err != nil || m.ID != "site-notes" {
		t.Fatalf("a good pack is refused: %v", err)
	}
	if !m.Runs(HookBundles, "wordpress", project.KindSite) || m.Runs(HookBundles, "html", project.KindSite) ||
		m.Runs(HookBundles, "wordpress", project.KindTheme) || m.Runs("other", "wordpress", project.KindSite) {
		t.Error("the pack runs in the wrong places")
	}

	otherKey, _ := SignFiles(files, licenceSign)
	for name, test := range map[string]struct {
		files map[string][]byte
		keys  Keys
		want  error
	}{
		"no trusted keys":     {good, Keys{}, ErrSignature},
		"licence key":         {otherKey, keys, ErrSignature},
		"unsigned":            {files, keys, ErrSignature},
		"changed code":        {with(good, CodeFile, "other"), keys, ErrDamaged},
		"changed manifest":    {with(good, ManifestFile, manifest+" "), keys, ErrDamaged},
		"added file":          {with(good, "extra.js", ""), keys, ErrDamaged},
		"missing file":        {without(good, CodeFile), keys, ErrDamaged},
		"changed list":        {with(good, ListFile, string(good[ListFile])+" "), keys, ErrSignature},
		"shortened signature": {with(good, SignatureFile, "x"), keys, ErrSignature},
	} {
		if _, err := VerifyFiles(test.files, test.keys); !errors.Is(err, test.want) {
			t.Errorf("%s: got %v, want %v", name, err, test.want)
		}
	}

	newer, _ := SignFiles(with(files, ManifestFile, strings.Replace(manifest, `"contract":1`, `"contract":2`, 1)), sign)
	if _, err := VerifyFiles(newer, keys); err == nil {
		t.Error("a pack for a newer contract passes")
	}
}

func with(files map[string][]byte, name, data string) map[string][]byte {
	out := maps.Clone(files)
	out[name] = []byte(data)
	return out
}

func without(files map[string][]byte, name string) map[string][]byte {
	out := maps.Clone(files)
	delete(out, name)
	return out
}

func TestALicenceIsOpenForItsYearAndSomeDays(t *testing.T) {
	for _, test := range []struct {
		until, checkBy, today string
		want                  error
	}{
		{"2027-12-25", "", "2027-12-25", nil},
		{"2027-12-25", "", "2028-01-01", nil},
		{"2027-12-25", "", "2028-01-02", ErrEnded},
		{"2027-12-25", "2027-02-01", "2027-02-01", nil},
		{"2027-12-25", "2027-02-01", "2027-02-02", ErrCheck},
		{"2027-12-25", "2027-02-01", "2028-02-02", ErrEnded},
		{"9999-12-31", "", "2099-01-01", nil},
		{"9999-12-31", "2027-02-01", "2027-02-02", ErrCheck},
		// A clock before the licence was made cannot stretch the year.
		{"2025-12-25", "", "2020-01-01", ErrEnded},
	} {
		now, _ := time.Parse(time.DateOnly, test.today)
		l := Licence{UpdatesUntil: test.until, CheckBy: test.checkBy, Issued: "2026-12-26"}
		if got := l.Open(now); got != test.want {
			t.Errorf("%+v: %v", test, got)
		}
	}
}

func TestLicenceCoversWhatWasReleasedInTime(t *testing.T) {
	packs, packSign := keyPair('a')
	licences, sign := keyPair('b')
	keys := Keys{Packs: []ed25519.PublicKey{packs}, Licences: []ed25519.PublicKey{licences}}
	l := Licence{V: 1, ID: "lic_1", Use: "desktop", Products: []string{"notes"}, UpdatesUntil: "2026-12-25", Computers: []string{"c_1"}}
	data, err := SignLicence(l, sign)
	if err != nil {
		t.Fatal(err)
	}
	got, err := ReadLicence(data, "c_1", keys)
	if err != nil {
		t.Fatal(err)
	}
	for _, test := range []struct {
		product, released string
		allowed           bool
	}{
		{"notes", "2020-01-01", true},
		{"notes", "2026-12-25", true},
		{"notes", "2026-12-26", false},
		{"other", "2020-01-01", false},
	} {
		err := got.Allows(Manifest{Product: test.product, Released: test.released})
		if (err == nil) != test.allowed {
			t.Errorf("%s of %s: %v", test.product, test.released, err)
		}
	}
	got.Products = []string{AllProducts}
	if err := got.Allows(Manifest{Product: "other", Released: "2020-01-01"}); err != nil {
		t.Errorf("the licence for everything leaves one out: %v", err)
	}

	for _, computer := range []string{"", "c_2"} {
		if _, err := ReadLicence(data, computer, keys); err == nil {
			t.Errorf("computer %q may use another's licence", computer)
		}
	}
	forged, _ := SignLicence(l, packSign)
	for name, file := range map[string][]byte{"pack key": forged, "not a licence": []byte("x"), "empty": []byte("{}")} {
		if _, err := ReadLicence(file, "c_1", keys); err == nil {
			t.Errorf("%s passes as a licence", name)
		}
	}
}
