package addons

import (
	"slices"

	"studiora/internal/domain/addon"
	"studiora/internal/ports"
)

var _ ports.AddOnPanels = (*Set)(nil)

func panelFiles(m addon.Manifest, contents map[string][]byte) map[string][]byte {
	if !slices.Contains(m.Hooks, addon.HookPanel) || len(contents[addon.PanelFile]) == 0 {
		return nil
	}
	files := map[string][]byte{addon.PanelFile: contents[addon.PanelFile]}
	if style := contents[addon.PanelStyle]; len(style) > 0 {
		files[addon.PanelStyle] = style
	}
	return files
}

// Extras implements ports.AddOnPanels.
func (s *Set) Extras() ports.AddOnExtras {
	defer s.hold()()
	out := ports.AddOnExtras{Panels: []ports.AddOnPanel{}, Permissions: []string{}}
	for _, p := range s.packs {
		if p.panel != nil {
			out.Panels = append(out.Panels, ports.AddOnPanel{ID: p.ID, Name: p.Name, Version: p.Version, Place: p.Place,
				Styled: p.panel[addon.PanelStyle] != nil})
		}
		for _, permission := range p.Permissions {
			if !slices.Contains(out.Permissions, permission) {
				out.Permissions = append(out.Permissions, permission)
			}
		}
	}
	return out
}

// PanelFile implements ports.AddOnPanels. Only the version in use answers, so
// an old address never mixes two versions.
func (s *Set) PanelFile(id, version, name string) ([]byte, bool) {
	defer s.hold()()
	for _, p := range s.packs {
		if p.ID == id && p.Version == version {
			data, ok := p.panel[name]
			return data, ok
		}
	}
	return nil, false
}
