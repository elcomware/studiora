package studio

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"path"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"studiora/internal/domain/design"
)

// The library (R23, atlas screen 43): sections saved once and inserted in
// any project. It lives in the user's app folder, not in a project:
//
//	<Library>/items/<id>.json      the node, its name and the files it uses
//	<Library>/assets/<id>/<name>   those files, copied from the project
//
// A section travels with its images and videos; inserting it copies them
// into the project, under a new name when the project has another file
// by that name.

// LibraryItem describes one saved section.
type LibraryItem struct {
	ID      string    `json:"id"`
	Name    string    `json:"name"`
	Type    string    `json:"type"` // the node type, for its icon
	SavedAt time.Time `json:"savedAt"`
	Assets  []string  `json:"assets"`
}

type libraryFile struct {
	LibraryItem
	Node design.Node `json:"node"`
}

// MaxLibraryNode bounds one saved section without its files.
const MaxLibraryNode = 256 << 10

var (
	ErrNoLibrary   = errors.New("the library is not available")
	ErrLibraryItem = errors.New("no such section in the library")
)

func (s *Service) libraryItems(ctx context.Context) (map[string][]byte, error) {
	if s.Library == "" {
		return nil, ErrNoLibrary
	}
	return s.Store.ReadTree(ctx, filepath.Join(s.Library, "items"))
}

// LibraryItems lists the saved sections, newest first. A damaged file is
// left out rather than failing the list.
func (s *Service) LibraryItems(ctx context.Context) ([]LibraryItem, error) {
	files, err := s.libraryItems(ctx)
	if err != nil {
		return nil, err
	}
	out := []LibraryItem{}
	for name, data := range files {
		if f, ok := readLibraryFile(name, data); ok {
			out = append(out, f.LibraryItem)
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].ID > out[j].ID })
	return out, nil
}

func readLibraryFile(name string, data []byte) (libraryFile, bool) {
	var f libraryFile
	if !strings.HasSuffix(name, ".json") || strings.Contains(name, "/") || json.Unmarshal(data, &f) != nil ||
		f.ID+".json" != name || !knownType(f.Node.Type) {
		return f, false
	}
	return f, true
}

func knownType(t design.NodeType) bool {
	_, ok := design.Vocabulary[t]
	return ok
}

// SaveToLibrary keeps a node of the project, with the files it uses, in
// the library under a name.
func (s *Service) SaveToLibrary(ctx context.Context, dir, name string, node design.Node) (LibraryItem, error) {
	files, err := s.libraryItems(ctx)
	if err != nil {
		return LibraryItem{}, err
	}
	if !knownType(node.Type) {
		return LibraryItem{}, fmt.Errorf("unknown element type %q", node.Type)
	}
	_, _, assets, err := s.assetState(ctx, dir)
	if err != nil {
		return LibraryItem{}, err
	}
	at, id := s.newID(files)
	item := LibraryItem{ID: id, Name: clipName(name, "Untitled section"), Type: string(node.Type), SavedAt: at, Assets: []string{}}
	carried := map[string][]byte{}
	for _, a := range design.NodeAssets(node) {
		if data, ok := assets[a]; ok {
			carried[a] = data
			item.Assets = append(item.Assets, a)
		}
	}
	data, err := json.MarshalIndent(libraryFile{LibraryItem: item, Node: node}, "", "  ")
	if err != nil {
		return LibraryItem{}, err
	}
	if len(data) > MaxLibraryNode {
		return LibraryItem{}, fmt.Errorf("this section is too large for the library (%d KB at most)", MaxLibraryNode>>10)
	}
	// Files first, so a listed section never misses one.
	if err := s.Store.WriteTree(ctx, filepath.Join(s.Library, "assets", id), carried); err != nil {
		return LibraryItem{}, err
	}
	files[id+".json"] = data
	if err := s.Store.WriteTree(ctx, filepath.Join(s.Library, "items"), files); err != nil {
		return LibraryItem{}, err
	}
	return item, nil
}

// InsertFromLibrary copies a saved section's files into the project and
// returns its node, ready to insert, with references to renamed files
// following them. A file the project already has, byte for byte, is
// shared rather than copied again.
func (s *Service) InsertFromLibrary(ctx context.Context, dir, id string) (design.Node, error) {
	files, err := s.libraryItems(ctx)
	if err != nil {
		return design.Node{}, err
	}
	f, ok := readLibraryFile(id+".json", files[id+".json"])
	if !ok || strings.ContainsAny(id, `/\`) {
		return design.Node{}, ErrLibraryItem
	}
	l, _, assets, err := s.assetState(ctx, dir)
	if err != nil {
		return design.Node{}, err
	}
	carried, err := s.Store.ReadTree(ctx, filepath.Join(s.Library, "assets", id))
	if err != nil {
		return design.Node{}, err
	}
	renames := map[string]string{}
	added := false
	for _, a := range f.Assets {
		data, ok := carried[a]
		if !ok {
			continue // removed from the library folder by hand: the reference stays, as it was
		}
		if old, ok := assets[a]; ok && bytes.Equal(old, data) {
			continue
		}
		taken := make([]string, 0, len(assets))
		for n := range assets {
			taken = append(taken, n)
		}
		to, err := AssetName(a, taken)
		if err != nil {
			return design.Node{}, err
		}
		// The library folder is outside the project: check its files as
		// strictly as an upload.
		if err := checkAsset(path.Ext(to), data); err != nil {
			return design.Node{}, fmt.Errorf("%s: %w", a, err)
		}
		assets[to] = data
		added = true
		if to != a {
			renames[a] = to
		}
	}
	if added {
		if err := s.Store.WriteTree(ctx, l.Assets(), assets); err != nil {
			return design.Node{}, err
		}
		s.assetsChanged(ctx, dir)
	}
	return design.RenameAssets(f.Node, renames), nil
}

// RemoveFromLibrary deletes a saved section and its files.
func (s *Service) RemoveFromLibrary(ctx context.Context, id string) error {
	files, err := s.libraryItems(ctx)
	if err != nil {
		return err
	}
	if _, ok := files[id+".json"]; !ok || strings.ContainsAny(id, `/\`) {
		return ErrLibraryItem
	}
	delete(files, id+".json")
	if err := s.Store.WriteTree(ctx, filepath.Join(s.Library, "items"), files); err != nil {
		return err
	}
	return s.Store.WriteTree(ctx, filepath.Join(s.Library, "assets", id), map[string][]byte{})
}
