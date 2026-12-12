package playground

import (
	"encoding/json"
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
	want := "--yes @wp-playground/cli@1.2.3 server --port=9400 --site-url=http://127.0.0.1:9400 --login " +
		"--blueprint=/p/bp.json --wp=7.2 --php=8.3 " +
		"--mount-before-install=/p/.studiora/runtime/wordpress:/wordpress/wp-content " +
		"--mount=/app/studiora:/wordpress/wp-content/plugins/studiora " +
		"--mount=/p/.studiora/build/wordpress/acme:/wordpress/wp-content/themes/acme " +
		"--mount=/p/.studiora/build/wordpress/acme-content:/wordpress/wp-content/studiora-content"
	if got != want {
		t.Fatalf("got\n%s\nwant\n%s", got, want)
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
	if got := strings.Join(first, ","); got != "defineWpConfigConsts,activatePlugin,activateTheme,setSiteOptions" {
		t.Fatal(got)
	}
	if _, later := parse(t, spec(), false); strings.Join(later, ",") != "defineWpConfigConsts,activatePlugin" {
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
