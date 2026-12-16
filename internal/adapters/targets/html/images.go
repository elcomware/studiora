package html

import (
	"fmt"
	"net/url"
	"path"
	"strings"

	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/ports"
)

// ImageExportWidths describes the static output's generated source sizes.
func (Target) ImageExportWidths() []int { return []int{480, 960, 1600} }

func renditionPath(src ports.Source, v export.ImageVariant) string {
	if path.Base(v.Name) != v.Name || !safeRel(v.Name) || v.Width <= 0 || v.Size <= 0 {
		return ""
	}
	name := path.Join("studiora-images", v.Name)
	if _, taken := src.AssetSize(name); taken {
		// A generated derivative must never shadow an original file.
		return ""
	}
	return design.AssetPrefix + name
}

func addRenditions(src ports.Source, bundle *export.Bundle) {
	if src.Preview {
		return
	}
	for _, image := range src.PreparedImages {
		for _, variant := range image.Variants {
			if name := renditionPath(src, variant); name != "" {
				if bundle.Media == nil {
					bundle.Media = map[string]export.MediaRef{}
				}
				bundle.Media[path.Join(bundle.Root, name)] = export.MediaRef{
					Name: export.ResponsiveMediaPrefix + variant.Name, Size: variant.Size,
				}
			}
		}
	}
}

// imageAttrs preserves the editor and original file. Published web output
// reserves its intrinsic ratio and advertises generated alternatives.
func (r *renderer) imageAttrs(ref string, lazy bool) string {
	if r.src.Preview || r.src.PreparedImages == nil {
		return ""
	}
	out := ` decoding="async"`
	if lazy {
		out += ` loading="lazy"`
	}
	name, local := strings.CutPrefix(ref, design.AssetPrefix)
	im, prepared := r.src.PreparedImages[name]
	if !local || !prepared || im.Width < 1 || im.Height < 1 {
		return out
	}
	out += fmt.Sprintf(` width="%d" height="%d"`, im.Width, im.Height)
	var alternatives []string
	for _, v := range im.Variants {
		if p := renditionPath(r.src, v); p != "" {
			alternatives = append(alternatives, fmt.Sprintf("%s %dw", r.assetSrc(p), v.Width))
		}
	}
	if len(alternatives) > 0 {
		// Retain the original for a large viewport or a browser without srcset.
		original := (&url.URL{Path: r.assetSrc(ref)}).EscapedPath()
		alternatives = append(alternatives, fmt.Sprintf("%s %dw", strings.ReplaceAll(original, ",", "%2C"), im.Width))
		out += fmt.Sprintf(` srcset="%s" sizes="100vw"`, esc(strings.Join(alternatives, ", ")))
	}
	return out
}
