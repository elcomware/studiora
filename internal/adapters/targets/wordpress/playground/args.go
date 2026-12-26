// Package playground runs a project's WordPress with the WordPress
// Playground CLI (@wp-playground/cli) under Node.js.
//
// Playground is the prototype runtime (ADR 0003): it needs no MySQL, Apache
// or system PHP, and keeps the site in SQLite under the project's
// .studiora/runtime/wordpress. The adapter sits behind ports.SiteRuntime so
// it can be replaced by a native PHP runtime without touching the core.
//
// The core hands the runtime a build folder with the compiled bundles; this
// package alone decides where they go inside WordPress.
package playground

import (
	"encoding/json"
	"fmt"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"

	"studiora/internal/adapters/targets/wordpress"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

// DefaultPackage is the CLI package npx runs, pinned so a project boots the
// same way next year. Verified by tests/live; bump it only with that test.
const DefaultPackage = "@wp-playground/cli@3.1.68"

// TargetID is the runtime folder and log name under .studiora.
const TargetID = wordpress.ID

// CompanionSlug is the folder of the Studiora companion plugin.
const CompanionSlug = wordpress.CompanionSlug

// MinNode is the oldest Node.js the Playground CLI supports.
var MinNode = [3]int{24, 18, 0}

// Mount maps a host folder into the Playground filesystem.
type Mount struct {
	Host, Guest string
	// BeforeInstall mounts are in place before WordPress checks whether it
	// is installed: wp-content (and its SQLite database) must be.
	BeforeInstall bool
}

const wpContent = "/wordpress/wp-content"

// Mounts lists what a project needs inside WordPress: the persistent
// wp-content, the companion plugin, and the compiled theme or plugin from
// the build folder; a website also gets its pages (live content bundle).
func Mounts(spec ports.SiteSpec, companionDir string) []Mount {
	m := []Mount{{Host: spec.Layout.RuntimeState(TargetID), Guest: wpContent, BeforeInstall: true}}
	if companionDir != "" {
		m = append(m, Mount{Host: companionDir, Guest: wpContent + "/plugins/" + CompanionSlug})
	}
	built := filepath.Join(spec.BuildDir, spec.Slug)
	switch spec.Kind {
	case project.KindPlugin:
		m = append(m, Mount{Host: built, Guest: wpContent + "/plugins/" + spec.Slug})
	case project.KindSite:
		m = append(m, Mount{Host: built, Guest: wpContent + "/themes/" + spec.Slug},
			// The site's pages, synced into WordPress by the companion plugin.
			Mount{Host: filepath.Join(spec.BuildDir, wordpress.ContentRoot(spec.Slug)), Guest: wpContent + "/" + wordpress.ContentGuestDir})
	default:
		m = append(m, Mount{Host: built, Guest: wpContent + "/themes/" + spec.Slug})
	}
	for _, p := range spec.Plugins {
		m = append(m, Mount{Host: filepath.Join(spec.BuildDir, p.Root), Guest: wpContent + "/plugins/" + p.Root})
	}
	return m
}

// Args builds the npx argument list for `server`. It is pure so the exact
// command line is covered by tests.
func Args(pkg string, spec ports.SiteSpec, mounts []Mount, port int, blueprint string) []string {
	return append(npxArgs(pkg), wordPressArgs(spec, mounts, false, port, blueprint)...)
}

// npxArgs prefer cached npm packages, and report transport failures without
// npm's default minute of retries.
func npxArgs(pkg string) []string {
	return []string{"--yes", "--prefer-offline", "--fetch-retries=0", "--loglevel=http", pkg}
}

// ServerArgs start every site the same way. The literal --debug includes the
// underlying network error in the pinned CLI's output.
func ServerArgs(port int, blueprint string, flags ...string) []string {
	args := append([]string{"server", "--port=" + strconv.Itoa(port), "--site-url=" + SiteURL(port)}, flags...)
	return append(args, "--debug", "--blueprint="+blueprint)
}

// workers is how many requests a WordPress preview answers at once. Each one
// is a whole PHP with its own memory, about 200 MB. By default Playground
// starts up to six. One is too few, because WordPress also asks itself for
// pages; a third made no page load faster.
const workers = 2

// wordPressArgs start a preview from the shared copy of WordPress when mounts
// hold it (unpacked), or let Playground fetch the version.
func wordPressArgs(spec ports.SiteSpec, mounts []Mount, unpacked bool, port int, blueprint string) []string {
	args := ServerArgs(port, blueprint, "--login")
	// Nothing in a preview talks to Redis or Memcached.
	args = append(args, "--workers="+strconv.Itoa(workers), "--no-redis", "--no-memcached")
	if unpacked {
		args = append(args, "--wordpress-install-mode=install-from-existing-files-if-needed", "--wp="+spec.Pins["wordpress"])
	} else if v := spec.Pins["wordpress"]; v != "" {
		if url := pinnedReleaseURL(v); url != "" {
			v = url
		}
		args = append(args, "--wp="+v)
	}
	if v := spec.Pins["php"]; v != "" {
		args = append(args, "--php="+v)
	}
	return append(args, MountArgs(mounts)...)
}

// MountArgs lists the mounts, those needed before the installation first.
func MountArgs(mounts []Mount) (args []string) {
	// host:guest cannot carry a host path with a colon, as every Windows path
	// has. One form serves all mounts, so their order stays the same.
	colon := slices.ContainsFunc(mounts, func(m Mount) bool { return strings.Contains(m.Host, ":") })
	mount := func(flag string, m Mount) {
		if colon {
			args = append(args, strings.Replace(flag, "--mount", "--mount-dir", 1), m.Host, m.Guest)
		} else {
			args = append(args, flag+"="+m.Host+":"+m.Guest)
		}
	}
	for _, m := range mounts {
		if m.BeforeInstall {
			mount("--mount-before-install", m)
		}
	}
	for _, m := range mounts {
		if !m.BeforeInstall {
			mount("--mount", m)
		}
	}
	return args
}

var fixedRelease = regexp.MustCompile(`^[0-9]+\.[0-9]+(\.[0-9]+)?$`)

// A fixed release URL makes the CLI check its ZIP cache without first
// consulting the WordPress release API. Aliases still use its resolver.
func pinnedReleaseURL(pin string) string {
	if version := fixedReleaseVersion(pin); version != "" {
		return "https://wordpress.org/wordpress-" + version + ".zip"
	}
	return ""
}

func fixedReleaseVersion(pin string) string {
	if !fixedRelease.MatchString(pin) {
		return ""
	}
	if strings.Count(pin, ".") == 2 {
		pin = strings.TrimSuffix(pin, ".0")
	}
	return pin
}

// BlueprintPath is where the boot blueprint is written for a project.
func BlueprintPath(l project.Layout) string { return blueprintPath(l, TargetID) }

func blueprintPath(l project.Layout, target string) string {
	return filepath.Join(l.Internal(), "runtime", target+"-blueprint.json")
}

// SiteURL is the loopback URL of a site on port.
func SiteURL(port int) string { return fmt.Sprintf("http://127.0.0.1:%d", port) }

// adminPath is where the running site is managed. It asks for a new sign-in:
// --login only signs a browser in once, and its cookies are shared by every
// preview on this computer, so a second start or project would ask for a
// password nobody was given.
const adminPath = "/wp-admin/?playground_force_auto_login_as_user=admin"

type step map[string]any

// Blueprint returns the boot blueprint. Steps that would overwrite the
// user's choices (theme, site title) run only on first boot; activating the
// companion plugin, the plugin being built and the add-ons' runs every boot.
func Blueprint(spec ports.SiteSpec, firstBoot bool) ([]byte, error) {
	steps := []step{
		{"step": "defineWpConfigConsts", "consts": map[string]any{
			"STUDIORA_DESKTOP":                    true,
			"PLAYGROUND_FORCE_AUTO_LOGIN_ENABLED": true, // for adminPath
		}},
		{"step": "activatePlugin", "pluginPath": CompanionSlug + "/studiora.php"},
	}
	landing := "/"
	if spec.Kind == project.KindPlugin {
		steps = append(steps, step{"step": "activatePlugin", "pluginPath": wordpress.ActivationPath(spec.Slug)})
		landing = "/wp-admin/plugins.php"
	}
	for _, p := range spec.Plugins {
		steps = append(steps, step{"step": "activatePlugin", "pluginPath": p.Activate})
	}
	if firstBoot {
		if spec.Kind != project.KindPlugin {
			steps = append(steps, step{"step": "activateTheme", "themeFolderName": spec.Slug})
		}
		steps = append(steps, step{"step": "setSiteOptions", "options": map[string]any{
			"blogname": spec.Name,
		}})
	}
	// Updating the raw permalink option during Blueprint loading leaves the
	// already initialized WP_Rewrite object on the old (dated) structure.
	// Set it through WordPress on first boot, and soft-flush the derived
	// rules on later boots to repair previously created preview sites
	// without replacing anyone's saved permalink format or .htaccess.
	routing := "<?php\nrequire_once '/wordpress/wp-load.php';\n"
	if firstBoot {
		routing += "global $wp_rewrite;\n$wp_rewrite->set_permalink_structure( '/%postname%/' );\n"
	}
	routing += "flush_rewrite_rules( false );\n"
	steps = append(steps, step{"step": "runPHP", "code": routing})
	return json.MarshalIndent(map[string]any{
		"$schema":     "https://playground.wordpress.net/blueprint-schema.json",
		"landingPage": landing,
		"steps":       steps,
	}, "", "  ")
}

// ParseNodeVersion parses `node --version` output such as "v24.18.1".
func ParseNodeVersion(s string) ([3]int, bool) {
	var v [3]int
	if n, _ := fmt.Sscanf(s, "v%d.%d.%d", &v[0], &v[1], &v[2]); n != 3 {
		return v, false
	}
	return v, true
}

// AtLeast reports whether v >= min.
func AtLeast(v, min [3]int) bool {
	for i := range v {
		if v[i] != min[i] {
			return v[i] > min[i]
		}
	}
	return true
}
