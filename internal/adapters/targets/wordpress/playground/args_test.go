package playground

import (
	"encoding/json"
	"path/filepath"
	"strings"
	"testing"

	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func spec() ports.SiteSpec {
	return ports.SiteSpec{
		ProjectID: "p1", Name: "Acme", Slug: "acme", Kind: project.KindSite,
		Layout:   project.Layout{Root: "/p"},
		BuildDir: "/p/.studiora/build/wordpress",
		Pins:     map[string]string{"wordpress": "7.2", "php": "8.3"},
	}
}

func TestArgsOrderAndFlags(t *testing.T) {
	s := spec()
	got := strings.Join(Args("@wp-playground/cli@1.2.3", s, Mounts(s, "/app/studiora"), 9400, "/p/bp.json"), " ")
	want := "--yes --prefer-offline --fetch-retries=0 --loglevel=http @wp-playground/cli@1.2.3 server --port=9400 --site-url=http://127.0.0.1:9400 --login --debug " +
		"--blueprint=/p/bp.json --workers=2 --no-redis --no-memcached --wp=https://wordpress.org/wordpress-7.2.zip --php=8.3 " +
		"--mount-before-install=" + filepath.FromSlash("/p/.studiora/runtime/wordpress") + ":/wordpress/wp-content " +
		"--mount=/app/studiora:/wordpress/wp-content/plugins/studiora " +
		"--mount=" + filepath.FromSlash("/p/.studiora/build/wordpress/acme") + ":/wordpress/wp-content/themes/acme " +
		"--mount=" + filepath.FromSlash("/p/.studiora/build/wordpress/acme-content") + ":/wordpress/wp-content/studiora-content"
	if got != want {
		t.Fatalf("got\n%s\nwant\n%s", got, want)
	}
}

// Every Windows path has a colon, which the host:guest form cannot carry.
func TestArgsMountPathsWithAColon(t *testing.T) {
	got := strings.Join(Args("cli", ports.SiteSpec{}, []Mount{
		{Host: `C:\Sites\acme`, Guest: "/wordpress/wp-content", BeforeInstall: true},
		{Host: `C:\Sites\theme`, Guest: "/wordpress/wp-content/themes/acme"},
	}, 9400, "bp.json"), " ")
	want := `--mount-dir-before-install C:\Sites\acme /wordpress/wp-content --mount-dir C:\Sites\theme /wordpress/wp-content/themes/acme`
	if !strings.HasSuffix(got, " "+want) {
		t.Fatalf("got\n%s\nwant it to end with\n%s", got, want)
	}
}

func TestReleaseURLUsesCanonicalWordPressArchiveNames(t *testing.T) {
	for pin, want := range map[string]string{
		"6.6":   "https://wordpress.org/wordpress-6.6.zip",
		"6.6.0": "https://wordpress.org/wordpress-6.6.zip",
		"6.6.1": "https://wordpress.org/wordpress-6.6.1.zip",
		"trunk": "",
	} {
		if got := pinnedReleaseURL(pin); got != want {
			t.Errorf("pin %q resolved to %q, want %q", pin, got, want)
		}
	}
}

func TestDockerPersistsBothBootCaches(t *testing.T) {
	got := strings.Join(DockerArgs(DockerSpec{
		Image: "node:test", Name: "studiora-test", CacheDir: "/cache/npm",
	}, nil), " ")
	for _, flag := range []string{"-v /cache/npm:/npm-cache", "-v " + filepath.FromSlash("/cache/npm/wordpress") + ":/tmp/.wordpress-playground"} {
		if !strings.Contains(got, flag) {
			t.Errorf("Docker args lack %q: %s", flag, got)
		}
	}
}

// Only a website carries pages; a theme project mounts just the theme.
func TestThemeProjectHasNoContentMount(t *testing.T) {
	s := spec()
	s.Kind = project.KindTheme
	for _, m := range Mounts(s, "") {
		if strings.Contains(m.Guest, "studiora-content") {
			t.Fatalf("theme project mounts content: %+v", m)
		}
	}
}

func TestPluginProjectMountsIntoPlugins(t *testing.T) {
	s := spec()
	s.Kind = project.KindPlugin
	m := Mounts(s, "")
	if len(m) != 2 || m[1].Guest != "/wordpress/wp-content/plugins/acme" {
		t.Fatalf("mounts = %+v", m)
	}
}

func TestAddOnPluginsAreMountedAndSwitchedOnAtEveryStart(t *testing.T) {
	s := spec()
	s.Plugins = []ports.LivePlugin{{Root: "site-notes", Activate: "site-notes/site-notes.php"}}
	mounts := Mounts(s, "")
	want := Mount{Host: filepath.Join(s.BuildDir, "site-notes"), Guest: "/wordpress/wp-content/plugins/site-notes"}
	if last := mounts[len(mounts)-1]; last != want {
		t.Fatalf("mounts = %+v", mounts)
	}
	for _, first := range []bool{true, false} {
		data, err := Blueprint(s, first)
		if err != nil || !strings.Contains(string(data), `"pluginPath": "site-notes/site-notes.php"`) {
			t.Fatalf("first %t: %v\n%s", first, err, data)
		}
	}
}

type blueprint struct {
	LandingPage string           `json:"landingPage"`
	Steps       []map[string]any `json:"steps"`
}

func parse(t *testing.T, s ports.SiteSpec, first bool) (blueprint, []string) {
	t.Helper()
	raw, err := Blueprint(s, first)
	if err != nil {
		t.Fatal(err)
	}
	var b blueprint
	if err := json.Unmarshal(raw, &b); err != nil {
		t.Fatal(err)
	}
	var names []string
	for _, st := range b.Steps {
		names = append(names, st["step"].(string))
	}
	return b, names
}

func TestBlueprintOnlyOverwritesChoicesOnFirstBoot(t *testing.T) {
	b, first := parse(t, spec(), true)
	if b.LandingPage != "/" {
		t.Fatal("site landing page should be the front end")
	}
	if got := strings.Join(first, ","); got != "defineWpConfigConsts,activatePlugin,activateTheme,setSiteOptions,runPHP" {
		t.Fatal(got)
	}
	if _, later := parse(t, spec(), false); strings.Join(later, ",") != "defineWpConfigConsts,activatePlugin,runPHP" {
		t.Fatal(later)
	}
}

func TestBlueprintForPluginProject(t *testing.T) {
	s := spec()
	s.Kind = project.KindPlugin
	raw, _ := Blueprint(s, true)
	got := string(raw)
	if strings.Contains(got, "activateTheme") || !strings.Contains(got, `"pluginPath": "acme/plugin.php"`) {
		t.Fatalf("plugin project must keep the default theme and activate its plugin:\n%s", got)
	}
}

func TestNodeVersion(t *testing.T) {
	cases := map[string]bool{"v24.18.0": true, "v24.18.1": true, "v25.0.0": true, "v24.17.9": false, "v22.0.0": false}
	for in, ok := range cases {
		v, parsed := ParseNodeVersion(in)
		if !parsed || AtLeast(v, MinNode) != ok {
			t.Errorf("%s: parsed=%v atLeast=%v want %v", in, parsed, AtLeast(v, MinNode), ok)
		}
	}
	if _, ok := ParseNodeVersion("bun 1.2"); ok {
		t.Fatal("garbage should not parse")
	}
}

func TestBlueprintRebuildsWordPressRoutingFromTheActivePermalinkStructure(t *testing.T) {
	for _, firstBoot := range []bool{true, false} {
		b, _ := parse(t, spec(), firstBoot)
		var routing string
		for _, step := range b.Steps {
			if step["step"] == "setSiteOptions" {
				if opts, ok := step["options"].(map[string]any); ok && opts["permalink_structure"] != nil {
					t.Fatal("updating the option directly can regenerate rules from the previously initialized permalink structure")
				}
			}
			if step["step"] == "runPHP" {
				routing, _ = step["code"].(string)
			}
		}
		if !strings.Contains(routing, "flush_rewrite_rules( false )") {
			t.Fatal("first boot and restarts must refresh derived rules without touching .htaccess")
		}
		if strings.Contains(routing, "set_permalink_structure") != firstBoot {
			t.Fatal("only the first boot may set the permalink format")
		}
	}
}
