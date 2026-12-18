package targetcoverage

import (
	"bytes"
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestSharedDividerStylePublishedProjectionKeepsNativeMarkupWithoutPrivateKeys(t *testing.T) {
	for _, target := range registeredTargets(t) {
		t.Run(target.Info().ID, func(t *testing.T) {
			src := source(t)
			src.Design.DividerStyles = []design.SharedDividerStyle{{
				ID: "private-divider-reference", Name: "PRIVATE AUTHOR CATALOG TITLE",
				Style: "double", Thickness: "6px", FixedColor: "#2c3c76",
			}}
			src.Design.Pages[0].Nodes = []design.Node{{Type: design.NodeSeparator, Props: map[string]string{
				"dividerKind": "line", "dividerStyle": "double", "dividerFixedColor": "#2c3c76", "borderWidth": "6px",
				"dividerStyleRef": "private-divider-reference", "anchor": "authored-divider", "dividerTopic": "true",
			}}}
			write := src.Design.ForWrite()
			if err := write.Validate(); err != nil {
				t.Fatal(err)
			}
			guest := write.PublishedDesign()
			src.Design = &guest
			result := compile(t, target, src)
			haveColor := false
			for name, b := range result.files {
				for _, needle := range []string{"private-divider-reference", "PRIVATE AUTHOR CATALOG TITLE", "dividerStyleRef", "dividerStyles"} {
					if bytes.Contains(b, []byte(needle)) {
						t.Errorf("private value %q escaped in %s", needle, name)
					}
				}
				if bytes.Contains(b, []byte("--divider-fixed-color: #2c3c76")) {
					haveColor = true
				}
			}
			if target.Info().ID == "drupal" {
				return
			}
			out := compiledPage(t, target, result, src.Slug)
			if !strings.Contains(out, "authored-divider") || !haveColor {
				t.Fatal("visible authored anchor or resolved fixed colour was lost")
			}
			if isWordPressGridTarget(target.Info().ID) && !strings.Contains(out, "<!-- wp:separator") {
				t.Fatal("resolved line is no longer a native editable Separator")
			}
		})
	}
}
