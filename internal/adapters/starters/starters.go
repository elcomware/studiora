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
	"maps"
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
	// file is a design JSON or a plugin's folder, inside from.
	file string
	from fs.FS
	// order places a design in the gallery, lowest first.
	order int
}

// Catalog implements ports.Starters.
type Catalog struct {
	designs, plugin []entry
	// Added returns what add-ons bring, each laid out like designs, with
	// designs/<id>/cover.webp (640x360) and cover-large.webp (1280x720). It
	// is asked every time, because add-ons come and go while the app runs.
	Added func() []fs.FS
	// Showcase returns what can be bought, laid out the same but without the
	// designs, and with view-1.webp and up of other pages (1280x720). A
	// starter that Added brings too is not shown twice.
	Showcase func() []fs.FS
}

var _ ports.Starters = (*Catalog)(nil)

var designKinds = []project.Kind{project.KindSite, project.KindTheme}

// New returns the built-in catalogue: the blank starter, every design with
// a designs/<id>/starter.json, then the plugin starters. Adding a design
// starter means adding its files; the tests check every one opens and is
// what its starter.json says.
func New(designs, plugins fs.FS) *Catalog {
	blank := entry{ports.StarterInfo{ID: BlankID, Kind: project.StarterBlank, Name: "Blank", Kinds: designKinds, Bare: true,
		Pages: 1, Languages: []string{"en"},
		Description: "A header, a footer and an empty home page. You design the rest.",
		Translations: map[string]ports.StarterText{"fr": {Name: "Page vierge",
			Description: "Un en-tête, un pied de page et une page d’accueil vide. Le reste est à vous."}}}, "designs/blank.json", designs, 0}
	plugin := entry{ports.StarterInfo{ID: "wp-block-plugin", Kind: project.StarterBlank, Name: "Block plugin",
		Kinds: []project.Kind{project.KindPlugin}, Targets: []string{"wordpress"},
		Description: "A WordPress plugin with one working block: a notice with a heading, a tone and any content inside. No build step.",
		Translations: map[string]ports.StarterText{"fr": {Name: "Extension de bloc",
			Description: "Une extension WordPress avec un bloc prêt à l’emploi : un avis avec un titre, un ton et le contenu de votre choix. Aucune compilation."}}}, "plugins/wordpress/basic-block", plugins, 0}
	return &Catalog{designs: append([]entry{blank}, designEntries(designs)...), plugin: []entry{plugin}}
}

// card is designs/<id>/starter.json.
type card struct {
	// Order places the starter in the gallery, lowest first.
	Order       int      `json:"order"`
	Name        string   `json:"name"`
	Category    string   `json:"category"`
	Description string   `json:"description"`
	Pages       int      `json:"pages"`
	Languages   []string `json:"languages"`
	Bare        bool     `json:"bare"`
	// Product is what must be bought, in a showcase only.
	Product      string                       `json:"product"`
	Translations map[string]ports.StarterText `json:"translations"`
}

// entries lists every starter in gallery order: the built-in designs, those
// of add-ons, then plugins. A built-in starter is never replaced.
func (c *Catalog) entries() []entry {
	taken := map[string]bool{}
	for _, e := range slices.Concat(c.designs, c.plugin) {
		taken[e.info.ID] = true
	}
	var more []entry
	add := func(from func() []fs.FS, shown bool) {
		if from == nil {
			return
		}
		for _, e := range designEntries(from()...) {
			if !shown {
				e.info.Product = ""
			} else if e.info.Product == "" {
				continue
			}
			if !taken[e.info.ID] {
				taken[e.info.ID], e.info.AddOn = true, true
				more = append(more, e)
			}
		}
	}
	add(c.Added, false)
	add(c.Showcase, true)
	// Buying one does not move it.
	slices.SortStableFunc(more, byOrder)
	return slices.Concat(c.designs, more, c.plugin)
}

func (c *Catalog) find(id string) (entry, error) {
	for _, e := range c.entries() {
		if e.info.ID == id {
			return e, nil
		}
	}
	return entry{}, fmt.Errorf("unknown starter %q", id)
}

// designEntries lists the design starters in gallery order. One that cannot
// be read is left out here, rather than keeping Studiora from starting; the
// tests report it for the built-in ones.
func designEntries(sources ...fs.FS) []entry {
	var out []entry
	for _, from := range sources {
		files, _ := fs.Glob(from, "designs/*/starter.json")
		for _, file := range files {
			var c card
			raw, err := fs.ReadFile(from, file)
			if err != nil || json.Unmarshal(raw, &c) != nil || c.Name == "" {
				continue
			}
			dir := path.Dir(file)
			views, _ := fs.Glob(from, dir+"/view-*.webp")
			out = append(out, entry{ports.StarterInfo{ID: path.Base(dir), Kind: project.StarterTemplate,
				Name: c.Name, Description: c.Description, Kinds: designKinds, Category: c.Category,
				Pages: c.Pages, Languages: c.Languages, Bare: c.Bare, Product: c.Product, Views: len(views), Translations: c.Translations}, dir + ".json", from, c.Order})
		}
	}
	slices.SortStableFunc(out, byOrder)
	return out
}

func byOrder(a, b entry) int { return cmp.Compare(a.order, b.order) }

func (c *Catalog) List() []ports.StarterInfo {
	entries := c.entries()
	out := make([]ports.StarterInfo, len(entries))
	for i, e := range entries {
		out[i] = e.info
	}
	return out
}

func (c *Catalog) Open(id string) (ports.Starter, error) {
	e, err := c.find(id)
	if err != nil {
		return ports.Starter{}, err
	}
	if e.info.Product != "" {
		return ports.Starter{}, fmt.Errorf("starter %q is part of a paid plan", id)
	}
	dir, isDesign := strings.CutSuffix(e.file, ".json")
	if !isDesign {
		files, err := readTree(e.from, e.file)
		return ports.Starter{Info: e.info, Files: files}, err
	}
	raw, err := fs.ReadFile(e.from, e.file)
	if err != nil {
		return ports.Starter{}, err
	}
	var d design.Document
	if err := json.Unmarshal(raw, &d); err != nil {
		return ports.Starter{}, fmt.Errorf("starter %s: %w", id, err)
	}
	// An add-on may be newer than this app.
	if err := d.CheckReadableSchema(); err != nil {
		return ports.Starter{}, fmt.Errorf("starter %s: %w", id, err)
	}
	assets, err := designAssets(e.from, dir)
	if err != nil {
		return ports.Starter{}, fmt.Errorf("starter %s: %w", id, err)
	}
	downloads, err := starterFlatFiles(e.from, dir, "downloads")
	if err != nil {
		return ports.Starter{}, fmt.Errorf("starter %s: %w", id, err)
	}
	if assets == nil {
		assets = downloads
	} else {
		maps.Copy(assets, downloads)
	}
	return ports.Starter{Info: e.info, Design: &d, Files: assets}, nil
}

// Picture implements ports.Starters.
func (c *Catalog) Picture(id, name string) ([]byte, error) {
	e, err := c.find(id)
	if err != nil {
		return nil, err
	}
	return fs.ReadFile(e.from, path.Join(strings.TrimSuffix(e.file, ".json"), name))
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
