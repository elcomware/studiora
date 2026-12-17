//go:build fresh

package fresh

import "studiora/internal/domain/design"

func dividerFixture() design.Node {
	return design.Node{Type: design.NodeGroup, Props: map[string]string{"anchor": "fresh-dividers"}, Children: []design.Node{
		{Type: design.NodeSeparator, Props: map[string]string{"dividerKind": "line", "dividerStyle": "double", "anchor": "fresh-double-rule", "dividerTopic": "true"}},
		{Type: design.NodeSeparator, Props: map[string]string{"dividerKind": "line", "dividerStyle": "fade", "anchor": "fresh-fade-rule", "borderWidth": "11px", "color": "accent"}},
		{Type: design.NodeSeparator, Props: map[string]string{"dividerKind": "text", "dividerText": "An authored divider caption"}},
		{Type: design.NodeSpacer, Props: map[string]string{"height": "2rem", "dividerSpace": "36px", "dividerSpaceMobile": "16px", "dividerSpecimen": "true"}},
	}}
}
