package playground

import (
	"context"
	"io"
	"path/filepath"

	"studiora/internal/ports"
)

// Kit is what the engine needs to know about the CMS it runs. Playground is
// PHP with a small web server, so another target can bring its own kit; a
// Runtime without one runs WordPress.
type Kit interface {
	// Target names the runtime's folder and log under .studiora.
	Target() string
	// Name is the CMS in messages.
	Name() string
	// New reports whether the project was never started before.
	New(spec ports.SiteSpec) bool
	// Ready reports whether everything Prepare fetches is on this computer.
	Ready(spec ports.SiteSpec) bool
	// Prepare makes the CMS and the project's state ready. What it writes to
	// log counts as progress.
	Prepare(ctx context.Context, spec ports.SiteSpec, log io.Writer) error
	// Blueprint is what runs before the first page.
	Blueprint(spec ports.SiteSpec) ([]byte, error)
	// Args are the server's arguments after the npm package.
	Args(spec ports.SiteSpec, port int, blueprint string) []string
	// Binds are the folders outside the project that Docker must see.
	Binds() []string
	// Probe is the address, below the site's, that answers when it is ready.
	Probe() string
	// Admin is the address, below the site's, of the CMS's administration.
	Admin() string
}

// wordPress is the kit of a Runtime that names none.
type wordPress struct{ companion string }

func (wordPress) Target() string { return TargetID }
func (wordPress) Name() string   { return "WordPress" }
func (wordPress) New(spec ports.SiteSpec) bool {
	return !exists(filepath.Join(spec.Layout.RuntimeState(TargetID), "database", ".ht.sqlite"))
}

func (wordPress) Ready(ports.SiteSpec) bool { return true } // Preflight looks at the archive

func (wordPress) Prepare(context.Context, ports.SiteSpec, io.Writer) error { return nil }

func (k wordPress) Blueprint(spec ports.SiteSpec) ([]byte, error) {
	return Blueprint(spec, k.New(spec))
}

func (k wordPress) Args(spec ports.SiteSpec, port int, blueprint string) []string {
	return wordPressArgs(spec, Mounts(spec, k.companion), port, blueprint)
}

func (k wordPress) Binds() []string {
	if k.companion == "" {
		return nil
	}
	return []string{k.companion}
}

func (wordPress) Probe() string { return "/wp-login.php" }

func (wordPress) Admin() string { return adminPath }

func (r *Runtime) kit() Kit {
	if r.Kit == nil {
		return wordPress{companion: r.CompanionDir}
	}
	return r.Kit
}
