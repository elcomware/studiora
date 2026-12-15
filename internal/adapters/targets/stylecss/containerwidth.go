package stylecss

import (
	"fmt"

	"studiora/internal/domain/design"
)

// ContainerWidthClass is shared by the preview and both editable export targets.
func ContainerWidthClass(n design.Node) string {
	switch n.Prop("containerWidth") {
	case "content", "wide", "full":
		return "studiora-width-" + n.Prop("containerWidth")
	}
	return ""
}

// ContainerWidthCSS sizes the outer box, leaving its children's layout alone.
// Using the containing block rather than viewport units keeps nested boxes in bounds.
func ContainerWidthCSS(content, wide, full, contentToken, wideToken string) string {
	return fmt.Sprintf(`:is(%[1]s, %[2]s, %[3]s) {
  box-sizing: border-box;
  inline-size: 100%%;
  min-inline-size: 0;
  max-inline-size: var(--studiora-container-limit, 100%%);
  margin-inline: auto;
}
%[1]s { --studiora-container-limit: min(100%%, var(%[4]s)); }
%[2]s { --studiora-container-limit: min(100%%, var(%[5]s)); }
%[3]s { --studiora-container-limit: 100%%; }
`, content, wide, full, contentToken, wideToken)
}
