package project

import (
	"errors"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func validInput() NewInput {
	return NewInput{
		ID:      "p_123",
		Name:    "  Acme Bakery ",
		Kind:    KindSite,
		Target:  "wordpress",
		Pins:    map[string]string{"wordpress": "7.2"},
		Starter: Starter{Kind: StarterBlank, ID: "blank"},
		Now:     time.Date(2026, 12, 12, 10, 0, 0, 999, time.FixedZone("x", 3600)),
	}
}

func TestNewBuildsNormalisedManifest(t *testing.T) {
	m, err := New(validInput())
	if err != nil {
		t.Fatal(err)
	}
	if m.Name != "Acme Bakery" || m.Slug != "acme-bakery" || m.Schema != SchemaVersion {
		t.Fatalf("unexpected manifest %+v", m)
	}
	if m.CreatedAt.Location() != time.UTC || m.CreatedAt.Nanosecond() != 0 {
		t.Fatalf("CreatedAt must be UTC seconds, got %v", m.CreatedAt)
	}
}

func TestNewRejects(t *testing.T) {
	cases := map[string]struct {
		mut  func(*NewInput)
		want error
	}{
		"empty name":     {func(i *NewInput) { i.Name = "   " }, ErrNameRequired},
		"long name":      {func(i *NewInput) { i.Name = strings.Repeat("a", 81) }, ErrNameTooLong},
		"unsluggable":    {func(i *NewInput) { i.Name = "日本語" }, ErrInvalidSlug},
		"no target":      {func(i *NewInput) { i.Target = "" }, ErrInvalidTarget},
		"bad target":     {func(i *NewInput) { i.Target = "Word Press" }, ErrInvalidTarget},
		"bad starter":    {func(i *NewInput) { i.Starter = Starter{Kind: "x", ID: "y"} }, ErrInvalidStarter},
		"template no id": {func(i *NewInput) { i.Starter = Starter{Kind: StarterTemplate} }, ErrInvalidStarter},
		"missing id":     {func(i *NewInput) { i.ID = "" }, ErrMissingID},
		"no kind":        {func(i *NewInput) { i.Kind = "" }, ErrInvalidKind},
		"unknown kind":   {func(i *NewInput) { i.Kind = "app" }, ErrInvalidKind},
		"newline name":   {func(i *NewInput) { i.Name = "A\nText Domain: evil" }, ErrNameControl},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			in := validInput()
			tc.mut(&in)
			if _, err := New(in); !errors.Is(err, tc.want) {
				t.Fatalf("got %v, want %v", err, tc.want)
			}
		})
	}
}

func TestValidateRefusesNewerSchema(t *testing.T) {
	m, _ := New(validInput())
	old := m
	old.Schema = 1
	if err := old.Validate(); !errors.Is(err, ErrOldSchema) {
		t.Fatalf("schema 1: %v", err)
	}
	m.Schema = SchemaVersion + 1
	if err := m.Validate(); !errors.Is(err, ErrUnsupportedSchema) {
		t.Fatalf("got %v", err)
	}
}

func TestSlugify(t *testing.T) {
	cases := map[string]string{
		"Acme Bakery":             "acme-bakery",
		"  --Hello,  World!":      "hello-world",
		"2026 Launch":             "site-2026-launch",
		"Café Été":                "caf-t",
		"a":                       "a",
		strings.Repeat("ab-", 40): strings.TrimRight(strings.Repeat("ab-", 20), "-"),
	}
	for in, want := range cases {
		if got := Slugify(in); got != want {
			t.Errorf("Slugify(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestValidSlug(t *testing.T) {
	for _, s := range []string{"ab", "my-site", "a1"} {
		if !ValidSlug(s) {
			t.Errorf("%q should be valid", s)
		}
	}
	for _, s := range []string{"", "a", "1a", "-a", "a-", "a--b", "A", "a_b", strings.Repeat("a", 61)} {
		if ValidSlug(s) {
			t.Errorf("%q should be invalid", s)
		}
	}
}

func TestKindCapabilities(t *testing.T) {
	if !KindSite.HasDesign() || !KindSite.BuildsContent() {
		t.Fatal("site has a design and content")
	}
	if !KindTheme.HasDesign() || KindTheme.BuildsContent() {
		t.Fatal("theme has only a design")
	}
	if KindPlugin.HasDesign() || KindPlugin.BuildsContent() {
		t.Fatal("plugin is target-specific code")
	}
	if !ValidTargetID("drupal") || ValidTargetID("x") || ValidTargetID("WordPress") {
		t.Fatal("target id rules")
	}
}

func TestLayout(t *testing.T) {
	l := Layout{Root: "/p"}
	for _, p := range []string{l.Build("wordpress"), l.Preview(), l.RuntimeState("wordpress"), l.RuntimeLog("wordpress")} {
		if !strings.HasPrefix(p, filepath.Join("/p", ".studiora")) {
			t.Errorf("%s escapes .studiora", p)
		}
	}
	if l.Design() != filepath.Join("/p", "design", "site.json") {
		t.Fatal(l.Design())
	}
	has := func(k Kind, dir string) bool {
		for _, d := range l.Dirs(k) {
			if d == dir {
				return true
			}
		}
		return false
	}
	if !has(KindTheme, l.Assets()) || has(KindTheme, l.Plugin()) || !has(KindPlugin, l.Plugin()) || has(KindPlugin, l.Assets()) {
		t.Fatal("dirs by kind")
	}
}
