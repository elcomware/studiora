package addons

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"maps"
	"path"
	"slices"
	"strings"

	"studiora/internal/domain/addon"
	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

// ownBundle is the project's theme or plugin as a pack sees it.
type ownBundle struct {
	Kind    export.Kind `json:"kind"`
	Root    string      `json:"root"`
	Version string      `json:"version"`
	// Paths are all its files. Files holds the ones a pack may change: the text
	// files directly in the root folder.
	Paths []string          `json:"paths"`
	Files map[string][]byte `json:"files"`
}

const maxOwnFile = 1 << 20

func readOwn(b export.Bundle) *ownBundle {
	own := &ownBundle{Kind: b.Kind, Root: b.Root, Version: b.Version, Paths: b.Paths(), Files: map[string][]byte{}}
	for name, data := range b.Files {
		if path.Dir(name) == b.Root && len(data) <= maxOwnFile && slices.Contains([]string{".php", ".css", ".txt"}, path.Ext(name)) {
			own.Files[name] = data
		}
	}
	return own
}

// Files implements ports.AddOns.
func (s *Set) Files(ctx context.Context, target string, src ports.Source, own []export.Bundle, settings map[string]json.RawMessage) ([]export.Bundle, []design.Issue) {
	defer s.hold()()
	kind := export.KindTheme
	if src.Kind == project.KindPlugin {
		kind = export.KindPlugin
	}
	at := slices.IndexFunc(own, func(b export.Bundle) bool { return b.Kind == kind })
	if at < 0 {
		return own, nil
	}
	out := slices.Clone(own)
	var issues []design.Issue
	fail := func(id, code, message string) {
		issues = append(issues, design.Issue{Path: "add-on/" + id, Code: code + id, Disposition: "omitted", Message: message})
	}
	for _, id := range slices.Sorted(maps.Keys(settings)) {
		if i := slices.IndexFunc(s.packs, func(p *pack) bool { return p.ID == id }); i >= 0 {
			p := s.packs[i]
			if !p.Runs(addon.HookFiles, target, src.Kind) {
				continue
			}
			changed, err := p.changeOwn(ctx, target, src, out[at], settings[id])
			if err != nil {
				fail(id, "addon-failed-", fmt.Sprintf("The add-on %q could not finish, so the export leaves its files out (%v).", p.Name["en"], err))
				continue
			}
			out[at] = changed
			continue
		}
		locked := s.locked()
		if i := slices.IndexFunc(locked, func(m addon.Manifest) bool { return m.ID == id }); i < 0 {
			fail(id, "addon-missing-", fmt.Sprintf("This project is set up for the add-on %q, which is not on this computer, so the export leaves its files out.", id))
		} else if locked[i].Runs(addon.HookFiles, target, src.Kind) {
			fail(id, "addon-locked-", fmt.Sprintf("The add-on %q is locked, so the export leaves its files out. Renew it on the Add-ons screen to have them again.", locked[i].Name["en"]))
		}
	}
	return out, issues
}

func (p *pack) changeOwn(ctx context.Context, target string, src ports.Source, b export.Bundle, settings json.RawMessage) (export.Bundle, error) {
	own := readOwn(b)
	var answer struct {
		Files map[string][]byte `json:"files"`
	}
	err := p.call(ctx, request{Contract: addon.Contract, Hook: addon.HookFiles, Target: target, Kind: src.Kind,
		Name: src.Name, Slug: src.Slug, SiteTitle: src.SiteTitle(), Design: src.Design, Settings: settings, Bundle: own}, &answer)
	if err != nil {
		return b, err
	}
	if len(answer.Files) == 0 {
		return b, errors.New("it added nothing")
	}
	// File systems of buyers may not tell upper from lower case.
	taken := map[string]bool{}
	for _, name := range own.Paths {
		taken[strings.ToLower(name)] = true
	}
	for name := range answer.Files {
		if !safePath(name, b.Root) {
			return b, fmt.Errorf("the path %q is not allowed", name)
		}
		if _, sent := own.Files[name]; !sent && taken[strings.ToLower(name)] {
			return b, fmt.Errorf("the project has its own file %q", name)
		}
	}
	files := maps.Clone(b.Files)
	maps.Copy(files, answer.Files)
	b.Files = files
	return b, nil
}
