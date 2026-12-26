// Package preview runs a project's website in a real Drupal on this computer,
// with the same engine as the WordPress preview: PHP in WebAssembly, SQLite.
//
// Drupal itself is downloaded once and shared by all projects. A project keeps
// only its sites/default folder, under .studiora/runtime/drupal. The compiled
// theme and content module are mounted as they would be installed; a small
// module of the preview's own (site/module) takes in each new build and opens
// the administration signed in.
package preview

import (
	"context"
	"crypto/rand"
	"embed"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"sync"

	"studiora/internal/adapters/targets/drupal"
	"studiora/internal/adapters/targets/wordpress/playground"
	"studiora/internal/ports"
)

//go:embed all:site
var embedded embed.FS

// Site is the preview's own code, to be extracted for Kit.SiteDir.
func Site() (fs.FS, error) { return fs.Sub(embedded, "site") }

// Kit runs Drupal in a playground.Runtime.
type Kit struct {
	// CacheDir keeps the downloaded Drupal.
	CacheDir string
	// SiteDir holds the extracted Site.
	SiteDir string

	known    map[string]release // tests; default releases
	fetching sync.Mutex
}

var _ playground.Kit = (*Kit)(nil)

func (k *Kit) releases() map[string]release {
	if k.known != nil {
		return k.known
	}
	return releases
}

func (*Kit) Target() string { return drupal.ID }
func (*Kit) Name() string   { return "Drupal" }

func version(spec ports.SiteSpec) string {
	if v := spec.Pins["drupal"]; v != "" {
		return v
	}
	return drupal.DefaultPins["drupal"]
}

func state(spec ports.SiteSpec) string { return spec.Layout.RuntimeState(drupal.ID) }

// New reports whether Drupal has yet to be installed for the project.
func (*Kit) New(spec ports.SiteSpec) bool {
	_, err := os.Stat(filepath.Join(state(spec), "installed"))
	return err != nil
}

func (k *Kit) Ready(spec ports.SiteSpec) bool { return k.hasCore(version(spec)) }

// description is what the preview's own code needs to know.
type description struct {
	Name   string `json:"name"`
	Module string `json:"module"`
}

func (k *Kit) Prepare(ctx context.Context, spec ports.SiteSpec, log io.Writer) error {
	if err := k.fetchCore(ctx, version(spec), log); err != nil {
		return err
	}
	dir := state(spec)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	// Until boot.php is done, settings.php turns visitors away.
	if err := os.Remove(filepath.Join(dir, "open")); err != nil && !errors.Is(err, fs.ErrNotExist) {
		return err
	}
	settings, err := os.ReadFile(filepath.Join(k.SiteDir, "settings.php"))
	if err != nil {
		return err
	}
	about, err := json.Marshal(description{Name: spec.Name, Module: drupal.ContentName(spec.Slug)})
	if err != nil {
		return err
	}
	for name, data := range map[string][]byte{"settings.php": settings, "preview.json": about} {
		if err := os.WriteFile(filepath.Join(dir, name), data, 0o644); err != nil {
			return err
		}
	}
	// Drupal signs links and sessions with the salt, so it stays.
	salt := filepath.Join(dir, "salt")
	if _, err := os.Stat(salt); errors.Is(err, fs.ErrNotExist) {
		return os.WriteFile(salt, []byte(rand.Text()+rand.Text()), 0o600)
	}
	return nil
}

func (*Kit) Blueprint(ports.SiteSpec) ([]byte, error) {
	return json.MarshalIndent(map[string]any{
		"$schema": "https://playground.wordpress.net/blueprint-schema.json",
		"steps":   []map[string]string{{"step": "runPHP", "code": "<?php require '/studiora/boot.php';"}},
	}, "", "  ")
}

// docroot is where the engine serves from, whatever runs in it.
const docroot = "/wordpress/"

func (k *Kit) mounts(spec ports.SiteSpec) []playground.Mount {
	mount := func(host, guest string) playground.Mount {
		return playground.Mount{Host: host, Guest: guest, BeforeInstall: true}
	}
	// One mount for each part keeps the shared copy free of the empty folders
	// that mounting inside it would leave there.
	var m []playground.Mount
	core := k.coreDir(version(spec))
	for _, name := range []string{"core", "vendor", "autoload.php", "autoload_runtime.php", "index.php", "update.php", "robots.txt"} {
		if _, err := os.Stat(filepath.Join(core, name)); err == nil {
			m = append(m, mount(filepath.Join(core, name), docroot+name))
		}
	}
	theme, content := drupal.ThemeName(spec.Slug), drupal.ContentName(spec.Slug)
	return append(m,
		mount(k.SiteDir, "/studiora"),
		mount(state(spec), docroot+"sites/default"),
		mount(filepath.Join(k.SiteDir, "module"), docroot+"modules/studiora_preview"),
		mount(filepath.Join(spec.BuildDir, theme), docroot+"themes/"+theme),
		mount(filepath.Join(spec.BuildDir, content), docroot+"modules/"+content),
		mount(filepath.Join(spec.BuildDir, drupal.BuildFolder), "/studiora-build"),
	)
}

func (k *Kit) Args(spec ports.SiteSpec, port int, blueprint string) []string {
	php := spec.Pins["php"]
	if php == "" {
		php = drupal.DefaultPins["php"]
	}
	args := append(playground.ServerArgs(port, blueprint),
		"--php="+php,
		"--wordpress-install-mode=do-not-attempt-installing", "--skip-sqlite-setup",
		// Several workers write to the same SQLite file without seeing each
		// other's locks, which damages it. One answers in turn.
		"--workers=1",
	)
	args = append(args, playground.MountArgs(k.mounts(spec))...)
	return append(args, "--php-ini", "auto_prepend_file", "/studiora/stand-ins.php")
}

func (k *Kit) Binds() []string { return []string{k.CacheDir, k.SiteDir} }

// Probe is a page without content, so that asking for it starts no session.
func (*Kit) Probe() string { return "/user/password" }

// Admin opens signed in, see site/module/src/Requests.php.
func (*Kit) Admin() string { return "/admin" }
