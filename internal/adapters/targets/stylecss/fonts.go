package stylecss

import (
	"fmt"

	"studiora/internal/domain/design"
)

// LocalFont holds a validated same-site font URL and safe family name.
type LocalFont struct{ Family, Source string }

func FontSource(f design.Font, assets map[string][]byte) (LocalFont, bool) {
	return FontSourceBySize(f, func(name string) (int64, bool) {
		data, ok := assets[name]
		return int64(len(data)), ok
	})
}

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

func FontIssues(fonts []design.Font, assets map[string][]byte) (out []design.Issue) {
	for i, f := range fonts {
		if f.Source == "" {
			continue
		}
		if _, ok := FontSource(f, assets); !ok {
			out = append(out, design.Issue{Path: fmt.Sprintf("tokens.fonts[%d].source", i),
				Message: fmt.Sprintf("%s is missing its font file. The export uses the fallback fonts.", f.Name)})
		}
	}
	return out
}
