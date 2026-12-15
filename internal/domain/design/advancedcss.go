package design

import (
	"fmt"
	"regexp"
	"slices"
	"strings"
)

const maxElementCSS = 4096

var (
	cssProperty = regexp.MustCompile(`^[a-z][a-z0-9-]{0,63}$`)
	cssValue    = regexp.MustCompile(`^[a-zA-Z0-9_#(),.+*/% \t\r\n-]+$`)
	cssFunction = regexp.MustCompile(`([a-zA-Z_][a-zA-Z0-9_-]*)[ \t\r\n]*\(`)
)

var localCSSFunctions = []string{
	"blur", "brightness", "calc", "circle", "clamp", "color", "color-mix",
	"conic-gradient", "contrast", "cubic-bezier", "drop-shadow", "ellipse", "fit-content",
	"grayscale", "hsl", "hsla", "hue-rotate", "hwb", "inset", "invert", "lab", "lch",
	"linear-gradient", "matrix", "matrix3d", "max", "min", "minmax", "oklab", "oklch",
	"opacity", "perspective", "polygon", "radial-gradient", "repeat", "repeating-conic-gradient",
	"repeating-linear-gradient", "repeating-radial-gradient", "rgb", "rgba", "rotate", "rotatex",
	"rotatey", "rotatez", "saturate", "scale", "scale3d", "scalex", "scaley", "sepia",
	"skew", "skewx", "skewy", "steps", "translate", "translate3d", "translatex", "translatey", "var",
}

// ElementDeclarations accepts declarations only, not a stylesheet. The
// intentionally conservative grammar excludes URLs, escapes, quoted strings,
// at-rules and selectors. General Custom CSS is the separate full stylesheet.
func ElementDeclarations(css string) ([]string, error) {
	if len(css) > maxElementCSS {
		return nil, fmt.Errorf("element CSS is limited to %d bytes", maxElementCSS)
	}
	if strings.Contains(css, "/*") || strings.Contains(css, "*/") {
		return nil, fmt.Errorf("element CSS does not accept comments")
	}
	var result []string
	for _, declaration := range strings.Split(css, ";") {
		declaration = strings.TrimSpace(declaration)
		if declaration == "" {
			continue
		}
		prop, value, ok := strings.Cut(declaration, ":")
		prop, value = strings.TrimSpace(prop), strings.TrimSpace(value)
		if !ok || !cssProperty.MatchString(prop) || !cssValue.MatchString(value) {
			return nil, fmt.Errorf("element CSS needs a property and value, without selectors or quoted values")
		}
		depth := 0
		for _, c := range value {
			if c == '(' {
				depth++
			}
			if c == ')' {
				depth--
			}
			if depth < 0 {
				break
			}
		}
		if depth != 0 {
			return nil, fmt.Errorf("unbalanced parentheses in element CSS property %s", prop)
		}
		for _, match := range cssFunction.FindAllStringSubmatch(value, -1) {
			if !slices.Contains(localCSSFunctions, strings.ToLower(match[1])) {
				return nil, fmt.Errorf("function %s is not allowed in element CSS", match[1])
			}
		}
		result = append(result, prop+": "+strings.Join(strings.Fields(value), " "))
	}
	return result, nil
}
