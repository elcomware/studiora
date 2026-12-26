package addons

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/ed25519"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"studiora/internal/adapters/starters"
	"studiora/internal/domain/addon"
	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
	builtin "studiora/starters"
)

func key(seed string) ed25519.PrivateKey {
	return ed25519.NewKeyFromSeed([]byte(strings.Repeat(seed, ed25519.SeedSize)))
}

var (
	packKey, licenceKey = key("a"), key("b")
	trusted             = addon.Keys{Packs: []ed25519.PublicKey{packKey.Public().(ed25519.PublicKey)},
		Licences: []ed25519.PublicKey{licenceKey.Public().(ed25519.PublicKey)}}
)

// code is the test add-on, compiled the way a real one is.
var code = sync.OnceValues(func() ([]byte, error) {
	dir, err := os.MkdirTemp("", "studiora-addon-*")
	if err != nil {
		return nil, err
	}
	defer os.RemoveAll(dir)
	out := filepath.Join(dir, "addon.wasm")
	build := exec.Command("go", "build", "-trimpath", "-ldflags=-s -w", "-o", out, "./testdata/pack")
	build.Env = append(os.Environ(), "GOOS=wasip1", "GOARCH=wasm", "CGO_ENABLED=0", "GOFLAGS=")
	if message, err := build.CombinedOutput(); err != nil {
		return nil, &exec.Error{Name: string(message), Err: err}
	}
	return os.ReadFile(out)
})

type clock string

func (c clock) Now() time.Time { t, _ := time.Parse(time.DateOnly, string(c)); return t }

func newSet(t *testing.T) *Set {
	t.Helper()
	dir := t.TempDir()
	s := &Set{Dir: filepath.Join(dir, "add-ons [1]"), Licences: filepath.Join(dir, "licences"), Computer: filepath.Join(dir, "computer"), Keys: trusted, Clock: clock("2026-12-20")}
	t.Cleanup(func() { s.Close(context.Background()) })
	if err := os.Mkdir(s.Dir, 0o755); err != nil {
		t.Fatal(err)
	}
	write(t, s.Computer, []byte("c_1\n"))
	licence, err := addon.SignLicence(addon.Licence{V: 1, ID: "lic_1", Products: []string{"notes"}, UpdatesUntil: "2026-12-25", Computers: []string{"c_1"}}, licenceKey)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(s.Licences, 0o755); err != nil {
		t.Fatal(err)
	}
	write(t, s.licenceFile("lic_1", licenceExt), licence)
	return s
}

func write(t *testing.T, name string, data []byte) {
	t.Helper()
	if err := os.WriteFile(name, data, 0o600); err != nil {
		t.Fatal(err)
	}
}

func addPack(t *testing.T, s *Set, version, released string, sign ed25519.PrivateKey) string {
	t.Helper()
	wasm, err := code()
	if err != nil {
		t.Fatal(err)
	}
	return addFile(t, s, "site-notes-"+version, map[string][]byte{addon.CodeFile: wasm, addon.ManifestFile: []byte(`{"contract":1,"id":"site-notes",
		"name":{"en":"Site notes"},"version":"` + version + `","released":"` + released + `","product":"notes",
		"hooks":["bundles","languages"],"targets":["wordpress"],"kinds":["site"]}`)}, sign)
}

func addFile(t *testing.T, s *Set, base string, contents map[string][]byte, sign ed25519.PrivateKey) string {
	t.Helper()
	files, err := addon.SignFiles(contents, sign)
	if err != nil {
		t.Fatal(err)
	}
	name := filepath.Join(s.Dir, base+Ext)
	out, err := os.Create(name)
	if err != nil {
		t.Fatal(err)
	}
	archive := zip.NewWriter(out)
	for file, data := range files {
		w, err := archive.Create(file)
		if err == nil {
			_, err = w.Write(data)
		}
		if err != nil {
			t.Fatal(err)
		}
	}
	if err := archive.Close(); err != nil {
		t.Fatal(err)
	}
	if err := out.Close(); err != nil {
		t.Fatal(err)
	}
	return name
}

func ask(s *Set, title, target string, kind project.Kind) ([]export.Bundle, []design.Issue) {
	src := ports.Source{Kind: kind, Name: "Acme", Slug: "acme", Design: &design.Document{Meta: design.Meta{Name: title}}}
	return s.Bundles(context.Background(), target, src, []export.Bundle{{Kind: export.KindTheme, Root: "acme"}})
}

func TestPackAddsItsPluginAndSeesNothingElse(t *testing.T) {
	s := newSet(t)
	addPack(t, s, "1.0.0", "2026-12-25", packKey)
	s.Load(context.Background())
	if problems := s.Installed().Problems; len(problems) != 0 {
		t.Fatal(problems)
	}
	bundles, issues := ask(s, "Acme Ltd", "wordpress", project.KindSite)
	if len(issues) != 0 || len(bundles) != 1 {
		t.Fatalf("%d bundles, %v", len(bundles), issues)
	}
	b := bundles[0]
	if b.Kind != export.KindPlugin || b.Root != "site-notes" || b.Name != "site-notes" || b.Version != "1.0.0" {
		t.Errorf("unexpected %+v", b)
	}
	want := "<?php // Acme Ltd for wordpress, contract 1, BUNDLES\n// files false, folder false, network false, environment 0\n"
	if got := string(b.Files["site-notes/site-notes.php"]); got != want {
		t.Errorf("got %q", got)
	}
	inside, issues := s.Languages(context.Background(), "wordpress", ports.Source{Kind: project.KindSite, Design: &design.Document{}})
	if len(issues) != 0 || len(inside) != 1 || !strings.Contains(string(inside[0].Files["site-notes/site-notes.php"]), "LANGUAGES") {
		t.Errorf("asked about languages it answers %+v, %v", inside, issues)
	}
	for _, other := range []struct {
		target string
		kind   project.Kind
	}{{"html", project.KindSite}, {"wordpress", project.KindTheme}} {
		if bundles, issues := ask(s, "Acme", other.target, other.kind); len(bundles)+len(issues) != 0 {
			t.Errorf("the pack also runs for %v", other)
		}
	}
}

func TestBrokenAnswersLeaveTheExportWithoutTheAddOn(t *testing.T) {
	s := newSet(t)
	addPack(t, s, "1.0.0", "2026-12-25", packKey)
	for _, title := range []string{"crash", "memory", "nonsense", "outside", "other folder", "taken", "theme", "version", "activate", "endless"} {
		if title == "endless" {
			usual := callTime
			callTime = time.Second
			defer func() { callTime = usual }()
		}
		bundles, issues := ask(s, title, "wordpress", project.KindSite)
		if len(bundles) != 0 || len(issues) != 1 || issues[0].Blocking || !strings.Contains(issues[0].Message, "Site notes") {
			t.Errorf("%s: %d bundles, %v", title, len(bundles), issues)
		}
	}
	// One bad answer does not spoil the next.
	callTime = time.Minute
	if bundles, issues := ask(s, "Acme", "wordpress", project.KindSite); len(bundles) != 1 || len(issues) != 0 {
		t.Errorf("after the failures: %d bundles, %v", len(bundles), issues)
	}
}

func TestOnlyCoveredSignedPacksLoad(t *testing.T) {
	for name, test := range map[string]struct {
		change func(t *testing.T, s *Set)
		packs  int
	}{
		"no pack":             {func(t *testing.T, s *Set) {}, 0},
		"good pack":           {func(t *testing.T, s *Set) { addPack(t, s, "1.0.0", "2026-12-25", packKey) }, 1},
		"signed by a licence": {func(t *testing.T, s *Set) { addPack(t, s, "1.0.0", "2026-12-25", licenceKey) }, 0},
		"no keys": {func(t *testing.T, s *Set) {
			addPack(t, s, "1.0.0", "2026-12-25", packKey)
			s.Keys = addon.Keys{}
		}, 0},
		"no licence": {func(t *testing.T, s *Set) {
			addPack(t, s, "1.0.0", "2026-12-25", packKey)
			_ = os.Remove(s.licenceFile("lic_1", licenceExt))
		}, 0},
		"another computer": {func(t *testing.T, s *Set) {
			addPack(t, s, "1.0.0", "2026-12-25", packKey)
			write(t, s.Computer, []byte("c_2"))
		}, 0},
		"cut off": {func(t *testing.T, s *Set) {
			file := addPack(t, s, "1.0.0", "2026-12-25", packKey)
			data, _ := os.ReadFile(file)
			write(t, file, data[:len(data)/2])
		}, 0},
	} {
		t.Run(name, func(t *testing.T) {
			s := newSet(t)
			test.change(t, s)
			if s.Installed(); len(s.packs) != test.packs {
				t.Errorf("%d packs, %v", len(s.packs), s.problems)
			}
			if name != "no pack" && test.packs == 0 && len(s.problems) != 1 {
				t.Errorf("want one reason, got %v", s.problems)
			}
		})
	}
}

// When the updates have ended, the last version covered keeps working.
func TestLastCoveredVersionStaysInUse(t *testing.T) {
	s := newSet(t)
	addPack(t, s, "1.0.0", "2026-01-01", packKey)
	addPack(t, s, "1.1.0", "2026-12-25", packKey)
	addPack(t, s, "2.0.0", "2026-12-26", packKey)
	s.Installed()
	if len(s.packs) != 1 || s.packs[0].Version != "1.1.0" {
		t.Fatalf("%d packs, %v", len(s.packs), s.problems)
	}
}

func TestLicenceFilesAreTheSignedOnes(t *testing.T) {
	s := newSet(t)
	write(t, filepath.Join(s.Licences, "wrong.licence.json"), []byte("{}"))
	want, _ := os.ReadFile(filepath.Join(s.Licences, "lic_1.licence.json"))
	if files := s.LicenceFiles(); len(files) != 1 || len(want) == 0 || !bytes.Equal(files[0], want) {
		t.Errorf("%q", files)
	}
}

// Starters need no code, and go away with the licence.
func TestStarterPackJoinsTheGallery(t *testing.T) {
	s := newSet(t)
	addPack(t, s, "1.0.0", "2026-12-25", packKey)
	addFile(t, s, "sample-starters-1.0.0", map[string][]byte{
		addon.ManifestFile: []byte(`{"contract":1,"id":"sample-starters","name":{"en":"Sample starters"},"version":"1.0.0",
			"released":"2026-12-25","product":"notes","hooks":["starters"]}`),
		"designs/sample.json":             []byte(`{"schema":1,"meta":{"name":"Sample"}}`),
		"designs/sample/starter.json":     []byte(`{"name":"Sample","pages":1}`),
		"designs/sample/assets/logo.svg":  []byte("<svg/>"),
		"designs/sample/cover-large.webp": []byte("large"),
		"designs/simple/starter.json":     []byte(`{"name":"Not the built-in one"}`),
	}, packKey)
	s.Load(context.Background())
	catalog := starters.New(builtin.Designs, builtin.Plugins)
	usual := len(catalog.List())
	catalog.Added = s.Starters
	list := catalog.List()
	if len(list) != usual+1 {
		t.Fatalf("%d starters, want %d; %v", len(list), usual+1, s.Installed().Problems)
	}
	if got := list[usual-1]; got.ID != "sample" || !got.AddOn {
		t.Errorf("before the plugins: %+v", got)
	}
	starter, err := catalog.Open("sample")
	if err != nil || starter.Design.Meta.Name != "Sample" || string(starter.Files["assets/logo.svg"]) != "<svg/>" {
		t.Errorf("%+v, %v", starter, err)
	}
	if picture, err := catalog.Picture("sample", "cover-large.webp"); err != nil || string(picture) != "large" {
		t.Errorf("picture %q, %v", picture, err)
	}
	if _, err := catalog.Picture("sample", "cover.webp"); err == nil {
		t.Error("a missing picture is no error")
	}
	if err := s.RemoveLicence("lic_1"); err != nil {
		t.Fatal(err)
	}
	if _, err := catalog.Open("sample"); err == nil || len(catalog.List()) != usual {
		t.Error("the starters stay without a licence")
	}
}

// The showcase needs no licence and never opens a design. What is bought
// takes its place in the gallery.
func TestShowcaseListsWhatCanBeBought(t *testing.T) {
	s := newSet(t)
	catalog := starters.New(builtin.Designs, builtin.Plugins)
	usual := len(catalog.List())
	catalog.Added, catalog.Showcase = s.Starters, s.Showcase
	addFile(t, s, "showcase-1.0.0", map[string][]byte{
		addon.ManifestFile: []byte(`{"contract":1,"id":"showcase","name":{"en":"On sale"},"version":"1.0.0",
			"released":"2026-12-25","product":"showcase","hooks":["showcase"]}`),
		"designs/first/starter.json":  []byte(`{"order":1,"name":"First","product":"first-starter"}`),
		"designs/second/starter.json": []byte(`{"order":2,"name":"Second","product":"notes"}`),
		"designs/second/view-1.webp":  []byte("one"),
		"designs/second/view-2.webp":  []byte("two"),
		"designs/free/starter.json":   []byte(`{"order":3,"name":"Without a product"}`),
		"designs/simple/starter.json": []byte(`{"name":"Not the built-in one","product":"notes"}`),
	}, packKey)
	if err := s.RemoveLicence("lic_1"); err != nil {
		t.Fatal(err)
	}
	list := catalog.List()
	if len(list) != usual+2 || len(s.Installed().Problems) != 0 {
		t.Fatalf("%d starters, want %d; %v", len(list), usual+2, s.Installed().Problems)
	}
	if first, second := list[usual-1], list[usual]; first.Product != "first-starter" || second.Product != "notes" || second.Views != 2 {
		t.Errorf("%+v %+v", first, second)
	}
	if picture, err := catalog.Picture("second", "view-2.webp"); err != nil || string(picture) != "two" {
		t.Errorf("picture %q, %v", picture, err)
	}
	if _, err := catalog.Open("second"); err == nil {
		t.Error("a starter that is only shown opened")
	}

	s = newSet(t)
	catalog.Added = s.Starters
	addFile(t, s, "second-1.0.0", map[string][]byte{
		addon.ManifestFile: []byte(`{"contract":1,"id":"second","name":{"en":"Second"},"version":"1.0.0",
			"released":"2026-12-25","product":"notes","hooks":["starters"]}`),
		"designs/second.json":         []byte(`{"schema":1,"meta":{"name":"Second"}}`),
		"designs/second/starter.json": []byte(`{"order":2,"name":"Second","product":"notes"}`),
	}, packKey)
	if list = catalog.List(); len(list) != usual+2 || list[usual].ID != "second" || list[usual].Product != "" {
		t.Errorf("a bought starter is listed as %+v", list)
	}
	if _, err := catalog.Open("second"); err != nil {
		t.Error(err)
	}
}
