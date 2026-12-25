// Package starters is the catalogue of embedded starters: neutral design
// starters for site and theme projects (any target) and plugin starters
// (one target each).
package starters

import (
	"cmp"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"path"
	"slices"
	"strings"

	"studiora/internal/domain/design"
	"studiora/internal/domain/downloadfile"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

// BlankID is the starter used for "start blank" site and theme projects.
const BlankID = "blank"

type entry struct {
	info ports.StarterInfo
	// file is a design JSON inside designs, or a folder inside plugins.
	file string
}

// Catalog implements ports.Starters.
type Catalog struct {
	designs, plugins fs.FS
	entries          []entry
}

var _ ports.Starters = (*Catalog)(nil)

var designKinds = []project.Kind{project.KindSite, project.KindTheme}

// New returns the built-in catalogue: the blank starter, every design with
// a designs/<id>/starter.json, then the plugin starters. Adding a design
// starter means adding its files; the tests check every one opens and is
// what its starter.json says.
func New(designs, plugins fs.FS) *Catalog {
	entries := []entry{{ports.StarterInfo{ID: BlankID, Kind: project.StarterBlank, Name: "Blank", Kinds: designKinds, Bare: true,
		Pages: 1, Languages: []string{"en"},
		Description: "A header, a footer and an empty home page. You design the rest.",
		Translations: map[string]ports.StarterText{"fr": {Name: "Page vierge",
			Description: "Un en-tête, un pied de page et une page d’accueil vide. Le reste est à vous."}}}, "designs/blank.json"}}
	entries = append(entries, designEntries(designs)...)
	entries = append(entries, entry{ports.StarterInfo{ID: "wp-block-plugin", Kind: project.StarterBlank, Name: "Block plugin",
		Kinds: []project.Kind{project.KindPlugin}, Targets: []string{"wordpress"},
		Description: "A WordPress plugin with one working block: a notice with a heading, a tone and any content inside. No build step.",
		Translations: map[string]ports.StarterText{"fr": {Name: "Extension de bloc",
			Description: "Une extension WordPress avec un bloc prêt à l’emploi : un avis avec un titre, un ton et le contenu de votre choix. Aucune compilation."}}}, "plugins/wordpress/basic-block"})
	return &Catalog{designs: designs, plugins: plugins, entries: entries}
}

// card is designs/<id>/starter.json.
type card struct {
	// Order places the starter in the gallery, lowest first.
	Order        int                          `json:"order"`
	Name         string                       `json:"name"`
	Category     string                       `json:"category"`
	Description  string                       `json:"description"`
	Pages        int                          `json:"pages"`
	Languages    []string                     `json:"languages"`
	Bare         bool                         `json:"bare"`
	Translations map[string]ports.StarterText `json:"translations"`
}

// designEntries lists the design starters in gallery order. The files are
// part of the build, so one that cannot be read is left out here and
// reported by the tests, rather than keeping Studiora from starting.
func designEntries(designs fs.FS) []entry {
	type placed struct {
		order int
		entry
	}
	files, _ := fs.Glob(designs, "designs/*/starter.json")
	var found []placed
	for _, file := range files {
		var c card
		raw, err := fs.ReadFile(designs, file)
		if err != nil || json.Unmarshal(raw, &c) != nil || c.Name == "" {
			continue
		}
		dir := path.Dir(file)
		found = append(found, placed{c.Order, entry{ports.StarterInfo{ID: path.Base(dir), Kind: project.StarterTemplate,
			Name: c.Name, Description: c.Description, Kinds: designKinds, Category: c.Category,
			Pages: c.Pages, Languages: c.Languages, Bare: c.Bare, Translations: c.Translations}, dir + ".json"}})
	}
	slices.SortStableFunc(found, func(a, b placed) int { return cmp.Compare(a.order, b.order) })
	out := make([]entry, len(found))
	for i, p := range found {
		out[i] = p.entry
	}
	return out
}

func (c *Catalog) List() []ports.StarterInfo {
	out := make([]ports.StarterInfo, len(c.entries))
	for i, e := range c.entries {
		out[i] = e.info
	}
	return out
}

func (c *Catalog) Open(id string) (ports.Starter, error) {
	for _, e := range c.entries {
		if e.info.ID != id {
			continue
		}
		if path.Ext(e.file) == ".json" {
			raw, err := fs.ReadFile(c.designs, e.file)
			if err != nil {
				return ports.Starter{}, err
			}
			var d design.Document
			if err := json.Unmarshal(raw, &d); err != nil {
				return ports.Starter{}, fmt.Errorf("starter %s: %w", id, err)
			}
			assets, err := designAssets(c.designs, strings.TrimSuffix(e.file, ".json"))
			if err != nil {
				return ports.Starter{}, fmt.Errorf("starter %s: %w", id, err)
			}
			downloads, err := starterFlatFiles(c.designs, strings.TrimSuffix(e.file, ".json"), "downloads")
			if err != nil {
				return ports.Starter{}, fmt.Errorf("starter %s: %w", id, err)
			}
			if len(downloads) > 0 {
				if assets == nil {
					assets = map[string][]byte{}
				}
				for name, data := range downloads {
					assets[name] = data
				}
			}
			return ports.Starter{Info: e.info, Design: &d, Files: assets}, nil
		}
		files, err := readTree(c.plugins, e.file)
		if err != nil {
			return ports.Starter{}, err
		}
		return ports.Starter{Info: e.info, Files: files}, nil
	}
	return ports.Starter{}, fmt.Errorf("unknown starter %q", id)
}

// designAssets reads <dir>/assets/*, keyed assets/<name> as the design
// refers to them. A starter without assets has none (nil).
func designAssets(fsys fs.FS, dir string) (map[string][]byte, error) {
	return starterFlatFiles(fsys, dir, "assets")
}

func starterFlatFiles(fsys fs.FS, dir, kind string) (map[string][]byte, error) {
	entries, err := fs.ReadDir(fsys, path.Join(dir, kind))
	if errors.Is(err, fs.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	files := map[string][]byte{}
	for _, e := range entries {
		if !e.Type().IsRegular() {
			return nil, fmt.Errorf("%s folders contain only flat regular files: %s", kind, e.Name())
		}
		if kind == "downloads" {
			info, err := e.Info()
			if err != nil {
				return nil, err
			}
			if len(files) >= 128 || info.Size() > downloadfile.MaxBytes {
				return nil, fmt.Errorf("starter download limit exceeded")
			}
		}
		b, err := fs.ReadFile(fsys, path.Join(dir, kind, e.Name()))
		if err != nil {
			return nil, err
		}
		files[kind+"/"+e.Name()] = b
	}
	return files, nil
}

// readTree reads every file under dir, keyed by path relative to dir.
func readTree(fsys fs.FS, dir string) (map[string][]byte, error) {
	sub, err := fs.Sub(fsys, dir)
	if err != nil {
		return nil, err
	}
	files := map[string][]byte{}
	err = fs.WalkDir(sub, ".", func(p string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return err
		}
		b, err := fs.ReadFile(sub, p)
		files[p] = b
		return err
	})
	if err == nil && len(files) == 0 {
		err = fmt.Errorf("starter folder %s is empty", dir)
	}
	return files, err
}
