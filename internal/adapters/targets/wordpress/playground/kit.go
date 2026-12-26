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
type wordPress struct {
	companion string
	// core is the shared copy of WordPress; without a folder, Playground
	// fetches WordPress itself.
	core coreStore
}

// shared reports whether the project's WordPress comes from the shared copy.
// Names such as "trunk" have no fixed release, so Playground resolves them.
func (k wordPress) shared(spec ports.SiteSpec) bool {
	return k.core.dir != "" && pinnedReleaseURL(spec.Pins["wordpress"]) != ""
}

func (wordPress) Target() string { return TargetID }
func (wordPress) Name() string   { return "WordPress" }
func (wordPress) New(spec ports.SiteSpec) bool {
	return !exists(filepath.Join(spec.Layout.RuntimeState(TargetID), "database", ".ht.sqlite"))
}

func (k wordPress) Ready(spec ports.SiteSpec) bool {
	pin := spec.Pins["wordpress"]
	return !k.shared(spec) || k.core.has(fixedReleaseVersion(pin)) || k.core.archive(pin) != ""
}

func (k wordPress) Prepare(ctx context.Context, spec ports.SiteSpec, log io.Writer) error {
	if !k.shared(spec) {
		return nil
	}
	pin := spec.Pins["wordpress"]
	if err := k.core.ensure(ctx, pin, log); err != nil {
		return err
	}
	if !k.New(spec) {
		return nil
	}
	return k.core.seed(ctx, fixedReleaseVersion(pin), spec.Layout.RuntimeState(TargetID))
}

func (k wordPress) Blueprint(spec ports.SiteSpec) ([]byte, error) {
	return Blueprint(spec, k.New(spec))
}

func (k wordPress) Args(spec ports.SiteSpec, port int, blueprint string) []string {
	mounts := Mounts(spec, k.companion)
	var core []Mount
	if k.shared(spec) {
		core = k.core.mounts(fixedReleaseVersion(spec.Pins["wordpress"]))
	}
	return wordPressArgs(spec, append(core, mounts...), core != nil, port, blueprint)
}

func (k wordPress) Binds() []string {
	var binds []string
	for _, dir := range []string{k.companion, k.core.dir} {
		if dir != "" {
			binds = append(binds, dir)
		}
	}
	return binds
}

func (wordPress) Probe() string { return "/wp-login.php" }

func (wordPress) Admin() string { return adminPath }

func (r *Runtime) kit() Kit {
	if r.Kit != nil {
		return r.Kit
	}
	k := wordPress{companion: r.CompanionDir}
	if r.CacheDir != "" {
		k.core = coreStore{dir: filepath.Join(r.CacheDir, "wordpress-core"), archives: r.keptArchives}
	}
	return k
}

// keptArchives lists where Playground kept a version's archive on this
// computer and for its Docker container.
func (r *Runtime) keptArchives(pin string) []string {
	var all []string
	for _, engine := range []Engine{EngineNode, EngineDocker} {
		if archive, legacy := r.archivePaths(engine, pin); archive != "" {
			all = append(append(all, archive), legacy...)
		}
	}
	return all
}
