package stylecss

import (
	"fmt"
	"strings"

	"studiora/internal/domain/design"
)

// ContentGutterCSS adds responsive fallback padding only to readable blocks
// at page-content boundaries, not to the viewport, landmarks, or full-width
// sections. Match the canvas border-box model even on targets that otherwise
// use content-box. Authored padding overrides these low-specificity declarations.
func ContentGutterCSS(boundaries, blocks string) string {
	return fmt.Sprintf(`@media (width < 1024px) {
  :root { --studiora-gutter-left: 1rem; --studiora-gutter-right: 1rem; }
  :where(%[1]s) > :where(%[2]s) {
    box-sizing: border-box;
    padding-left: var(--studiora-gutter-left);
    padding-right: var(--studiora-gutter-right);
  }
  :where(%[1]s) > :where(%[2]s) > * {
    --studiora-gutter-left: 0px;
    --studiora-gutter-right: 0px;
  }
}
@media (600px <= width < 1024px) {
  :root { --studiora-gutter-left: 1.5rem; --studiora-gutter-right: 1.5rem; }
}
`, boundaries, blocks)
}

// AuthoredGutterRules stop a nested fallback on any side whose wrapper
// already supplies padding. The marker tracks the same applicable scopes.
func AuthoredGutterRules(b *strings.Builder, sel string, node design.Node) {
	switch node.Type {
	case design.NodeGroup, design.NodeColumns, design.NodeColumn, design.NodeContent:
	default:
		return
	}
	var supplied = map[design.Device]struct{ left, right bool }{}
	for key, value := range node.Props {
		if value == "" {
			continue
		}
		prop, device := design.SplitProp(key)
		sides := supplied[device]
		switch prop {
		case "padding", "paddingX":
			sides.left, sides.right = true, true
		case "paddingLeft":
			sides.left = true
		case "paddingRight":
			sides.right = true
		case "advancedCss":
			declarations, _ := design.ElementDeclarations(value)
			for _, declaration := range declarations {
				name, _, _ := strings.Cut(declaration, ":")
				switch name {
				case "padding", "padding-inline", "padding-inline-start", "padding-inline-end":
					// Logical sides depend on writing direction; preserve authored spacing.
					sides.left, sides.right = true, true
				case "padding-left":
					sides.left = true
				case "padding-right":
					sides.right = true
				}
			}
		}
		supplied[device] = sides
	}
	for _, scope := range []struct {
		device design.Device
		media  string
	}{
		{"", ""}, {design.DeviceMobile, "(width < 600px)"}, {design.DeviceTablet, "(600px <= width < 1024px)"},
	} {
		sides := supplied[scope.device]
		if !sides.left && !sides.right {
			continue
		}
		if scope.media != "" {
			fmt.Fprintf(b, "@media %s { ", scope.media)
		}
		fmt.Fprintf(b, "%s {", sel)
		if sides.left {
			b.WriteString(" --studiora-gutter-left: 0px;")
		}
		if sides.right {
			b.WriteString(" --studiora-gutter-right: 0px;")
		}
		b.WriteString(" }")
		if scope.media != "" {
			b.WriteString(" }")
		}
		b.WriteString("\n")
	}
}
