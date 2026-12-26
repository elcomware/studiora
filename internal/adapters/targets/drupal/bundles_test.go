package drupal

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestTwigKeepsAuthoredBracesAsText(t *testing.T) {
	for in, want := range map[string]string{
		`<p>{{ x }}</p>`:                        `<p>{{ '{{' }} x }}</p>`,
		`{% if %}{# note #}`:                    `{{ '{%' }} if %}{{ '{#' }} note #}`,
		word("content"):                         `{{ page.content }}`,
		word("part", "part_top"):                `{{ page.part_top }}`,
		word("title"):                           `{{ studiora['[studiora-title]'] }}`,
		`<nav a="b">[studiora-languages]</nav>`: `{{ studiora['<nav a="b">[studiora-languages]</nav>'] }}`,
		`<img src="@studiora@/assets/a.png">`:   `<img src="{{ studiora['@studiora@/assets/'] }}a.png">`,
		word("breadcrumbs", "It's | home", "›"): `{{ studiora['[studiora-breadcrumbs|It%27s%20%7C%20home|%E2%80%BA]'] }}`,
	} {
		if got := twig(in); got != want {
			t.Errorf("twig(%q)\n got %s\nwant %s", in, got, want)
		}
	}
}

func TestNamesFitDrupalsLimits(t *testing.T) {
	long := strings.Repeat("very-long-", 9) + "name"
	b := builder{src: ports.Source{Slug: "my-site"}}
	if a, b := b.menuID(long+"a"), b.menuID(long+"b"); len(a) > 32 || a == b {
		t.Errorf("menus %q and %q", a, b)
	}
	if name := machineName(long) + contentSuffix; len(name) > 50 || machineName(long) == machineName(long+"2") {
		t.Errorf("machine name %q", name)
	}
	if machineName("my-site") != "studiora_my_site" || b.menuID("main") != "my-site-main" {
		t.Error("short names stay readable")
	}
}

func TestSectionsDrupalsEditorWouldChangeAreEditedAsCode(t *testing.T) {
	inside := func(kind design.NodeType) []design.Node {
		return []design.Node{{Type: design.NodeGroup, Children: []design.Node{{Type: kind}}}}
	}
	for _, kind := range []design.NodeType{design.NodeSlideshow, design.NodeForm, design.NodeContactForm, design.NodeChoice, design.NodeEmbed, design.NodeMap} {
		if !anyNode(inside(kind), editorChanges) {
			t.Errorf("%s inside a group is opened in the text editor", kind)
		}
	}
	if anyNode(inside(design.NodeTable), editorChanges) {
		t.Error("ordinary sections open in the text editor")
	}
}
