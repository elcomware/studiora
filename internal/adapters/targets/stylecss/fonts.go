package stylecss

import (
	"fmt"

	"studiora/internal/domain/design"
)

// LocalFont holds a validated same-site font URL and safe family name.
type LocalFont struct{ Family, Source string }

// FontSourceBySize validates the reference without loading the font.
func FontSourceBySize(f design.Font, size func(string) (int64, bool)) (LocalFont, bool) {
	name, ok := design.FontSourceName(f.Source)
	if !ok || size == nil {
		return LocalFont{}, false
	}
	n, exists := size(name)
	if !exists || n <= 0 {
		return LocalFont{}, false
	}
	return LocalFont{Family: "Studiora " + f.Slug, Source: f.Source}, true
}

func (f LocalFont) Stack(fallback string) string {
	return fmt.Sprintf("%q, %s", f.Family, fallback)
}

func FontIssues(fonts []design.Font, assetSize func(string) (int64, bool)) (out []design.Issue) {
	for i, f := range fonts {
		if f.Source == "" {
			continue
		}
		if _, ok := FontSourceBySize(f, assetSize); !ok {
			out = append(out, design.Issue{Path: fmt.Sprintf("tokens.fonts[%d].source", i),
				Message: fmt.Sprintf("%s is missing its font file. The export uses the fallback fonts.", f.Name)})
		}
	}
	return out
}
