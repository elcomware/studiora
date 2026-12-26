package addons

import (
	"slices"

	"studiora/internal/domain/addon"
	"studiora/internal/domain/project"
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
	out := ports.AddOnExtras{Panels: []ports.AddOnPanel{}, Permissions: []string{}, Locked: []ports.LockedAddOn{}}
	for _, p := range s.packs {
		if p.panel != nil {
			out.Panels = append(out.Panels, ports.AddOnPanel{ID: p.ID, Name: p.Name, Version: p.Version, Place: p.Place,
				Styled: p.panel[addon.PanelStyle] != nil, Targets: slices.Concat([]string{}, p.Targets), Kinds: slices.Concat([]project.Kind{}, p.Kinds)})
		}
		for _, permission := range p.Permissions {
			if !slices.Contains(out.Permissions, permission) {
				out.Permissions = append(out.Permissions, permission)
			}
		}
	}
	for _, m := range s.locked() {
		out.Locked = append(out.Locked, ports.LockedAddOn{ID: m.ID, Name: m.Name})
	}
	return out
}

// locked needs mu. It lists each add-on that waits for its licence once.
func (s *Set) locked() []addon.Manifest {
	var out []addon.Manifest
	is := func(id string) func(addon.Manifest) bool { return func(m addon.Manifest) bool { return m.ID == id } }
	for _, p := range s.problems {
		if p.Locked() && !slices.ContainsFunc(out, is(p.Pack.ID)) &&
			!slices.ContainsFunc(s.packs, func(in *pack) bool { return in.ID == p.Pack.ID }) {
			out = append(out, *p.Pack)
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
