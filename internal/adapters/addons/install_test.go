package addons

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"testing"

	"studiora/internal/domain/addon"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestComputerCodeIsMadeOnceAndKept(t *testing.T) {
	s := &Set{Computer: filepath.Join(t.TempDir(), "new", "computer")}
	code, err := s.ComputerCode()
	if err != nil || !computerCode.MatchString(code) {
		t.Fatalf("%q, %v", code, err)
	}
	if again, _ := (&Set{Computer: s.Computer}).ComputerCode(); again != code {
		t.Fatalf("%q became %q", code, again)
	}
}

func licenceFor(t *testing.T, id, product, computer, until string) []byte {
	t.Helper()
	data, err := addon.SignLicence(addon.Licence{V: 1, ID: id, Products: []string{product}, UpdatesUntil: until, Computers: []string{computer}}, licenceKey)
	if err != nil {
		t.Fatal(err)
	}
	return data
}

// What is added works at once, without a new start of the app.
func TestAddedFilesAreUsedAtOnce(t *testing.T) {
	made := newSet(t)
	file := addPack(t, made, "1.0.0", "2026-12-25", packKey)
	pack, _ := os.ReadFile(file)

	dir := t.TempDir()
	s := &Set{Dir: filepath.Join(dir, "addons"), Licences: filepath.Join(dir, "licences"), Computer: filepath.Join(dir, "computer"), Keys: trusted, Clock: clock("2026-12-20")}
	t.Cleanup(func() { s.Close(context.Background()) })
	computer, _ := s.ComputerCode()

	if m, err := s.SavePack(pack); err != nil || m.ID != "site-notes" {
		t.Fatal(m, err)
	}
	if got := s.Installed(); len(got.Packs) != 0 || len(got.Problems) != 1 || !errors.Is(got.Problems[0].Err, ports.ErrNoLicence) {
		t.Fatalf("without a licence: %+v", got)
	}
	if _, err := s.SaveLicence(licenceFor(t, "lic_1", "notes", computer, "2026-12-25"), &ports.LicencePlace{Key: "k", Install: "1"}); err != nil {
		t.Fatal(err)
	}
	if bundles, issues := ask(s, "Acme", "wordpress", project.KindSite); len(bundles) != 1 || len(issues) != 0 {
		t.Fatalf("%d bundles, %v", len(bundles), issues)
	}
	// The same licence from a file keeps its key.
	if _, err := s.SaveLicence(licenceFor(t, "lic_1", "notes", computer, "2027-12-25"), nil); err != nil {
		t.Fatal(err)
	}
	if place, ok := s.Place("lic_1"); !ok || place.Key != "k" {
		t.Fatal("the key is lost", place)
	}
	if err := s.RemoveLicence("lic_1"); err != nil {
		t.Fatal(err)
	}
	if bundles, _ := ask(s, "Acme", "wordpress", project.KindSite); len(bundles) != 0 {
		t.Fatal("the pack still runs without its licence")
	}
	if _, ok := s.Place("lic_1"); ok {
		t.Fatal("the place on the key is still there")
	}
}

func TestWrongFilesChangeNothing(t *testing.T) {
	s := newSet(t)
	kept := s.licenceFile("lic_1", licenceExt)
	before, _ := os.ReadFile(kept)
	write(t, s.Computer, []byte("0123456789abcdef0123456789abcdef"))
	foreign, _ := os.ReadFile(addPack(t, newSet(t), "1.0.0", "2026-12-25", licenceKey))
	strange, _ := os.ReadFile(addPack(t, newSet(t), "..", "2026-12-25", packKey))

	_, other := s.SaveLicence(licenceFor(t, "lic_1", "notes", "another", "2026-12-25"), nil)
	_, unsigned := s.SaveLicence([]byte(`{"payload":"e30=","signature":""}`), nil)
	_, outside := s.SaveLicence(licenceFor(t, "../lic", "notes", "0123456789abcdef0123456789abcdef", "2026-12-25"), nil)
	_, text := s.SavePack([]byte("not a pack"))
	_, signature := s.SavePack(foreign)
	_, name := s.SavePack(strange)
	for _, test := range []struct{ got, want error }{
		{other, addon.ErrComputer}, {unsigned, addon.ErrSignature}, {outside, addon.ErrDamaged}, {text, addon.ErrDamaged}, {signature, addon.ErrSignature}, {name, addon.ErrDamaged},
	} {
		if !errors.Is(test.got, test.want) {
			t.Errorf("got %v, want %v", test.got, test.want)
		}
	}
	after, _ := os.ReadFile(kept)
	packs, _ := os.ReadDir(s.Dir)
	licences, _ := os.ReadDir(s.Licences)
	if string(after) != string(before) || len(packs) != 0 || len(licences) != 1 {
		t.Fatalf("something was saved: %v", packs)
	}
}

// A plan and an add-on bought alone work side by side.
func TestSeveralLicencesWorkTogether(t *testing.T) {
	s := newSet(t)
	computer := "0123456789abcdef0123456789abcdef"
	write(t, s.Computer, []byte(computer))
	addPack(t, s, "1.0.0", "2026-12-25", packKey)
	for id, product := range map[string]string{"lic_1": "other", "lic_2": "notes"} {
		if _, err := s.SaveLicence(licenceFor(t, id, product, computer, "2026-12-25"), nil); err != nil {
			t.Fatal(err)
		}
	}
	if got := s.Installed(); len(got.Licences) != 2 || len(got.Packs) != 1 || len(got.Problems) != 0 {
		t.Fatalf("%+v", got)
	}
	write(t, s.licenceFile("lic_3", licenceExt), []byte("{}"))
	if err := s.RemoveLicence("lic_1"); err != nil {
		t.Fatal(err)
	}
	if got := s.Installed(); len(got.Licences) != 1 || len(got.Packs) != 1 || len(got.Problems) != 1 {
		t.Fatalf("a broken licence stops the good one: %+v", got)
	}
	_ = s.RemoveLicence("lic_2")
	if got := s.Installed(); len(got.Packs) != 0 {
		t.Fatalf("%+v", got)
	}
}

// The year ends while the app is open, and the renewal opens the add-on again.
func TestAnAddOnLocksAfterItsYearAndOpensOnRenewal(t *testing.T) {
	s := newSet(t)
	computer := "0123456789abcdef0123456789abcdef"
	write(t, s.Computer, []byte(computer))
	addPack(t, s, "1.0.0", "2026-12-01", packKey)
	renew := func(until string) {
		t.Helper()
		if _, err := s.SaveLicence(licenceFor(t, "lic_1", "notes", computer, until), nil); err != nil {
			t.Fatal(err)
		}
	}
	runs := func(day string, want bool) {
		t.Helper()
		s.Clock = clock(day)
		bundles, issues := ask(s, "Acme", "wordpress", project.KindSite)
		locked := s.Extras().Locked
		if want && (len(bundles) != 1 || len(issues) != 0 || len(locked) != 0) {
			t.Fatalf("%s: %d bundles, %v, locked %v", day, len(bundles), issues, locked)
		}
		if !want && (len(bundles) != 0 || len(issues) != 1 || issues[0].Code != "addon-locked-site-notes" || len(locked) != 1 || locked[0].Name["en"] != "Site notes") {
			t.Fatalf("%s: %d bundles, %v, locked %v", day, len(bundles), issues, locked)
		}
		// Without the add-on the languages of a page become pages again.
		inside, issues := s.Languages(context.Background(), "wordpress", ports.Source{Kind: project.KindSite, Design: &design.Document{}})
		if want != (len(inside) == 1) || want != (len(issues) == 0) {
			t.Fatalf("%s: %d for languages, %v", day, len(inside), issues)
		}
	}
	renew("2026-12-25")
	runs("2026-12-25", true)
	runs("2027-01-01", true) // the days left to renew
	runs("2027-01-02", false)
	renew("2027-12-25")
	runs("2027-01-02", true)
}
