// Package starters is the catalogue of embedded starters: neutral design
// starters for site and theme projects (any target) and plugin starters
// (one target each).
package starters

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"path"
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

// New returns the built-in catalogue. Adding a starter means adding its
// file and a row here; the tests check every row opens and is valid.
func New(designs, plugins fs.FS) *Catalog {
	return &Catalog{designs: designs, plugins: plugins, entries: []entry{
		{ports.StarterInfo{ID: BlankID, Kind: project.StarterBlank, Name: "Blank", Kinds: designKinds,
			Description: "A header, a footer and an empty home page. You design the rest."}, "designs/blank.json"},
		{ports.StarterInfo{ID: "simple", Kind: project.StarterTemplate, Name: "Simple business", Kinds: designKinds,
			Description: "Navigation, a hero front page, About and Contact pages and a footer."}, "designs/simple.json"},
		{ports.StarterInfo{ID: "agency", Kind: project.StarterTemplate, Name: "Agency", Kinds: designKinds,
			Description: "A strategy agency: services, a working process, and a contact page with a sidebar."}, "designs/agency.json"},
		{ports.StarterInfo{ID: "portfolio", Kind: project.StarterTemplate, Name: "Portfolio", Kinds: designKinds,
			Description: "A design studio: a slideshow of selected projects, a profile and a contact page."}, "designs/portfolio.json"},
		{ports.StarterInfo{ID: "restaurant", Kind: project.StarterTemplate, Name: "Restaurant", Kinds: designKinds,
			Description: "A neighbourhood restaurant: its logo, a seasonal menu, opening hours and a contact page."}, "designs/restaurant.json"},

		{ports.StarterInfo{ID: "wp-block-plugin", Kind: project.StarterBlank, Name: "Block plugin",
			Kinds: []project.Kind{project.KindPlugin}, Targets: []string{"wordpress"},
			Description: "A WordPress plugin with one server-rendered block, ready to change. No build step."}, "plugins/wordpress/basic-block"},
	}}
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
