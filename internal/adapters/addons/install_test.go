package addons

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"testing"

	"studiora/internal/domain/addon"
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

func licenceFor(t *testing.T, computer, until string) []byte {
	t.Helper()
	data, err := addon.SignLicence(addon.Licence{V: 1, Products: []string{"notes"}, UpdatesUntil: until, Computers: []string{computer}}, licenceKey)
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
	s := &Set{Dir: filepath.Join(dir, "addons"), Licence: filepath.Join(dir, "licence.json"), Computer: filepath.Join(dir, "computer"), Keys: trusted}
	t.Cleanup(func() { s.Close(context.Background()) })
	computer, _ := s.ComputerCode()

	if m, err := s.SavePack(pack); err != nil || m.ID != "site-notes" {
		t.Fatal(m, err)
	}
	if got := s.Installed(); len(got.Packs) != 0 || len(got.Problems) != 1 || !errors.Is(got.Problems[0].Err, ports.ErrNoLicence) {
		t.Fatalf("without a licence: %+v", got)
	}
	if _, err := s.SaveLicence(licenceFor(t, computer, "2026-12-25")); err != nil {
		t.Fatal(err)
	}
	if bundles, issues := ask(s, "Acme", "wordpress", project.KindSite); len(bundles) != 1 || len(issues) != 0 {
		t.Fatalf("%d bundles, %v", len(bundles), issues)
	}
	if err := s.SavePlace(ports.LicencePlace{Key: "k", Install: "1"}); err != nil {
		t.Fatal(err)
	}
	if err := s.RemoveLicence(); err != nil {
		t.Fatal(err)
	}
	if bundles, _ := ask(s, "Acme", "wordpress", project.KindSite); len(bundles) != 0 {
		t.Fatal("the pack still runs without its licence")
	}
	if _, ok := s.Place(); ok {
		t.Fatal("the place on the key is still there")
	}
}

func TestWrongFilesChangeNothing(t *testing.T) {
	s := newSet(t)
	before, _ := os.ReadFile(s.Licence)
	write(t, s.Computer, []byte("0123456789abcdef0123456789abcdef"))
	foreign, _ := os.ReadFile(addPack(t, newSet(t), "1.0.0", "2026-12-25", licenceKey))
	strange, _ := os.ReadFile(addPack(t, newSet(t), "..", "2026-12-25", packKey))

	_, other := s.SaveLicence(licenceFor(t, "another", "2026-12-25"))
	_, unsigned := s.SaveLicence([]byte(`{"payload":"e30=","signature":""}`))
	_, text := s.SavePack([]byte("not a pack"))
	_, signature := s.SavePack(foreign)
	_, name := s.SavePack(strange)
	for _, test := range []struct{ got, want error }{
		{other, addon.ErrComputer}, {unsigned, addon.ErrSignature}, {text, addon.ErrDamaged}, {signature, addon.ErrSignature}, {name, addon.ErrDamaged},
	} {
		if !errors.Is(test.got, test.want) {
			t.Errorf("got %v, want %v", test.got, test.want)
		}
	}
	after, _ := os.ReadFile(s.Licence)
	packs, _ := os.ReadDir(s.Dir)
	if string(after) != string(before) || len(packs) != 0 {
		t.Fatalf("something was saved: %v", packs)
	}
}
