// Package project defines what a Studiora project is: the manifest stored in
// studiora.json and the folder layout around it.
//
// It is pure and CMS-neutral: no filesystem, process, Wails or CMS
// dependency. A project names a primary target (the CMS it previews on and
// exports to by default) but its design can be exported to any target that
// supports its kind.
package project

import (
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"
	"unicode"
)

// ManifestFile is the file that marks a folder as a Studiora project.
const ManifestFile = "studiora.json"

// SchemaVersion is the manifest format version this build writes. Readers
// must refuse versions newer than they understand rather than guess.
const SchemaVersion = 2

// Kind is what a project builds.
type Kind string

const (
	// KindSite builds a design (theme) plus content (pages, menus, media).
	KindSite Kind = "site"
	// KindTheme builds only a design: a theme/template for a CMS.
	KindTheme Kind = "theme"
	// KindPlugin builds an extension for one CMS (a WordPress plugin, later
	// a Drupal module …). Extensions are code, so they are not portable
	// between targets.
	KindPlugin Kind = "plugin"
)

// Kinds lists every kind in display order.
var Kinds = []Kind{KindSite, KindTheme, KindPlugin}

// Valid reports whether k is a known kind.
func (k Kind) Valid() bool { return k == KindSite || k == KindTheme || k == KindPlugin }

// HasDesign reports whether the project's source is a neutral design
// document (portable to any target) rather than target-specific code.
func (k Kind) HasDesign() bool { return k == KindSite || k == KindTheme }

// BuildsContent reports whether the project exports content.
func (k Kind) BuildsContent() bool { return k == KindSite }

// StarterKind says how a project's source began.
type StarterKind string

const (
	StarterBlank    StarterKind = "blank"
	StarterTemplate StarterKind = "template"
)

// Starter records what a project was created from.
type Starter struct {
	Kind StarterKind `json:"kind"`
	ID   string      `json:"id"`
}

// Manifest is the content of studiora.json.
type Manifest struct {
	Schema int    `json:"schema"`
	ID     string `json:"id"`
	Name   string `json:"name"`
	Slug   string `json:"slug"`
	Kind   Kind   `json:"kind"`
	// Target is the primary target: where Studio previews on a real CMS and
	// what Export uses by default. Design projects can export to others.
	Target string `json:"target"`
	// Pins fixes runtime versions per target ("wordpress": "7.2",
	// "php": "8.3") so a project opened a year later boots the same stack.
	Pins      map[string]string `json:"pins,omitempty"`
	Starter   Starter           `json:"starter"`
	CreatedAt time.Time         `json:"createdAt"`
}

// Errors returned by validation. Callers compare with errors.Is.
var (
	ErrNameRequired      = errors.New("project name is required")
	ErrNameTooLong       = errors.New("project name is longer than 80 characters")
	ErrNameControl       = errors.New("project name cannot contain line breaks or control characters")
	ErrInvalidSlug       = errors.New("project slug must be 2-60 lowercase letters, digits or hyphens, starting with a letter")
	ErrInvalidTarget     = errors.New("project target must be a target id such as wordpress or html")
	ErrUnsupportedSchema = errors.New("project was saved by a newer Studiora")
	// ErrOldSchema marks schema 1 (development builds before the generic
	// core: "cms" and "wordpress" instead of "target" and "pins").
	ErrOldSchema      = errors.New("project was made by an early development build of Studiora and cannot be opened; create it again")
	ErrInvalidStarter = errors.New("starter must be blank or a template with an id")
	ErrMissingID      = errors.New("project id is required")
	ErrInvalidKind    = errors.New("project kind must be site, theme or plugin")
)

var targetRe = regexp.MustCompile(`^[a-z][a-z0-9-]{1,31}$`)

// ValidTargetID reports whether s is well-formed as a target id. Whether the
// target exists is the application's question, not the domain's.
func ValidTargetID(s string) bool { return targetRe.MatchString(s) }

// NewInput is everything needed to create a manifest.
type NewInput struct {
	ID      string
	Name    string
	Kind    Kind
	Target  string
	Pins    map[string]string
	Starter Starter
	Now     time.Time
}

// New builds and validates a manifest for a fresh project.
func New(in NewInput) (Manifest, error) {
	name := strings.TrimSpace(in.Name)
	m := Manifest{
		Schema:    SchemaVersion,
		ID:        in.ID,
		Name:      name,
		Slug:      Slugify(name),
		Kind:      in.Kind,
		Target:    in.Target,
		Pins:      in.Pins,
		Starter:   in.Starter,
		CreatedAt: in.Now.UTC().Truncate(time.Second),
	}
	if err := m.Validate(); err != nil {
		return Manifest{}, err
	}
	return m, nil
}

// Validate checks a manifest read from disk or built by New.
func (m Manifest) Validate() error {
	if m.Schema < SchemaVersion {
		return ErrOldSchema
	}
	if m.Schema > SchemaVersion {
		return fmt.Errorf("%w (schema %d, this build reads up to %d)", ErrUnsupportedSchema, m.Schema, SchemaVersion)
	}
	if m.ID == "" {
		return ErrMissingID
	}
	if m.Name == "" {
		return ErrNameRequired
	}
	if len([]rune(m.Name)) > 80 {
		return ErrNameTooLong
	}
	// The name is written into file headers by targets; a line break would
	// end a header field and let the rest become a new one.
	for _, r := range m.Name {
		if unicode.IsControl(r) {
			return ErrNameControl
		}
	}
	if !m.Kind.Valid() {
		return ErrInvalidKind
	}
	if !ValidSlug(m.Slug) {
		return ErrInvalidSlug
	}
	if !ValidTargetID(m.Target) {
		return ErrInvalidTarget
	}
	switch m.Starter.Kind {
	case StarterBlank, StarterTemplate:
		if m.Starter.ID == "" {
			return ErrInvalidStarter
		}
	default:
		return ErrInvalidStarter
	}
	return nil
}

// Slugify turns a display name into a slug: lowercase ASCII letters, digits
// and single hyphens. Non-ASCII letters are dropped rather than
// transliterated, so "Café Été" becomes "caf-t"; callers show the slug to the
// user before creating anything.
func Slugify(name string) string {
	var b strings.Builder
	hyphen := false
	for _, r := range strings.ToLower(name) {
		switch {
		case r < unicode.MaxASCII && (unicode.IsLetter(r) || unicode.IsDigit(r)):
			b.WriteRune(r)
			hyphen = false
		case b.Len() > 0 && !hyphen:
			b.WriteByte('-')
			hyphen = true
		}
	}
	s := strings.TrimRight(b.String(), "-")
	if len(s) > 60 {
		s = strings.TrimRight(s[:60], "-")
	}
	// A slug must start with a letter: text domains, namespaces and
	// machine names derived from it break otherwise in several CMSs.
	if s != "" && !unicode.IsLetter(rune(s[0])) {
		s = "site-" + s
	}
	return s
}

// ValidSlug reports whether s is acceptable as a project slug.
func ValidSlug(s string) bool {
	if len(s) < 2 || len(s) > 60 {
		return false
	}
	if s[0] < 'a' || s[0] > 'z' || s[len(s)-1] == '-' {
		return false
	}
	for i := 0; i < len(s); i++ {
		c := s[i]
		ok := (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '-'
		if !ok || (c == '-' && s[i-1] == '-') {
			return false
		}
	}
	return true
}
