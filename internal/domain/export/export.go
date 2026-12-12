// Package export defines what leaves a project. A target compiles a project
// into one or more bundles; each bundle becomes one zip in exports/.
//
//   - theme:   a design compiled for one CMS (WordPress block theme, Drupal
//     theme, Joomla template). Installs without any content.
//   - content: a site's pages, menus and media in the CMS's import format.
//   - site:    a self-contained static site (HTML target): design and content
//     together, because static HTML has no separate theme layer.
//   - plugin:  an extension for one CMS.
//
// Bundles are kept in memory as path → bytes so compilers stay pure (and can
// later run in the browser as WebAssembly for the web-hosted Studio).
package export

import (
	"fmt"
	"path/filepath"
	"sort"
	"time"
)

// Kind is the type of export artifact.
type Kind string

const (
	KindTheme   Kind = "theme"
	KindPlugin  Kind = "plugin"
	KindContent Kind = "content"
	KindSite    Kind = "site"
)

// Bundle is one compiled output, file paths are slash-separated and include
// the bundle's top folder (e.g. "acme/style.css").
type Bundle struct {
	Kind Kind   `json:"kind"`
	Root string `json:"root"`
	// Version is what the CMS will show for the bundle (theme or plugin
	// header); the target fills it because only it knows where it lives.
	Version string            `json:"version"`
	Files   map[string][]byte `json:"-"`
}

// Paths returns the bundle's file paths in sorted order.
func (b Bundle) Paths() []string {
	out := make([]string, 0, len(b.Files))
	for p := range b.Files {
		out = append(out, p)
	}
	sort.Strings(out)
	return out
}

// Artifact describes one written zip.
type Artifact struct {
	Target string `json:"target"`
	Kind   Kind   `json:"kind"`
	Path   string `json:"path"`
	Bytes  int64  `json:"bytes"`
}

// FileName returns the zip name for a bundle: <slug>-<target>-<kind>-<version>.zip.
// Versioned bundles overwrite an export of the same version; content has no
// version, so it is timestamped.
func FileName(slug, target string, kind Kind, version string, at time.Time) string {
	if kind == KindContent {
		return fmt.Sprintf("%s-%s-content-%s.zip", slug, target, at.UTC().Format("20060102-150405"))
	}
	if version == "" {
		version = "0.0.0"
	}
	return fmt.Sprintf("%s-%s-%s-%s.zip", slug, target, kind, version)
}

// Excluded reports whether a source path must stay out of an export
// (editor state, OS metadata, VCS folders).
func Excluded(rel string) bool {
	switch filepath.Base(rel) {
	case ".DS_Store", "Thumbs.db", ".git", ".svn", "node_modules", ".studiora":
		return true
	}
	return false
}
