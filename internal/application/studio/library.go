package studio

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"path"
	"path/filepath"
	"slices"
	"sort"
	"strings"
	"time"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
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
	return s.listLibraryItems(ctx, false)
}

// OrdinaryLibrarySections lists gap-eligible items without loading or copying
// their media. Check eligibility again when resolving an item for insertion.
func (s *Service) OrdinaryLibrarySections(ctx context.Context) ([]LibraryItem, error) {
	return s.listLibraryItems(ctx, true)
}

func (s *Service) listLibraryItems(ctx context.Context, ordinaryOnly bool) ([]LibraryItem, error) {
	files, err := s.libraryItems(ctx)
	if err != nil {
		return nil, err
	}
	out := []LibraryItem{}
	for name, data := range files {
		if f, ok := readLibraryFile(name, data); ok && (!ordinaryOnly || f.Node.IsOrdinarySection()) {
			out = append(out, f.LibraryItem)
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].ID > out[j].ID })
	return out, nil
}

func readLibraryFile(name string, data []byte) (libraryFile, bool) {
	var f libraryFile
	if !strings.HasSuffix(name, ".json") || strings.Contains(name, "/") || json.Unmarshal(data, &f) != nil ||
		f.ID == "" || strings.ContainsAny(f.ID, `/\:`) || f.ID+".json" != name || !knownType(f.Node.Type) {
		return f, false
	}
	for _, asset := range f.Assets {
		if !simpleAsset(asset) {
			return f, false
		}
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
	s.libraryMu.Lock()
	defer s.libraryMu.Unlock()
	defer s.lockProject(dir)()
	files, err := s.libraryItems(ctx)
	if err != nil {
		return LibraryItem{}, err
	}
	if !knownType(node.Type) {
		return LibraryItem{}, fmt.Errorf("unknown element type %q", node.Type)
	}
	_, doc, assets, err := s.assetState(ctx, dir)
	if err != nil {
		return LibraryItem{}, err
	}
	root, base := filepath.Dir(s.Library), filepath.Base(s.Library)+"/"
	var at time.Time
	var id, reservation string
	for {
		at, id = s.newID(files)
		reservation = base + "assets/" + id + "/.pending"
		err = s.Store.WriteFile(ctx, root, reservation, nil)
		if errors.Is(err, fs.ErrExist) {
			files[id+".json"] = nil
			continue
		}
		if err != nil {
			return LibraryItem{}, err
		}
		break
	}
	defer func() { _ = s.Store.RemoveFile(context.WithoutCancel(ctx), root, reservation) }()
	item := LibraryItem{ID: id, Name: clipName(name, "Untitled section"), Type: string(node.Type), SavedAt: at, Assets: []string{}}
	for _, a := range design.NodeAssets(node) {
		if _, ok := assets[a]; ok && simpleAsset(a) {
			item.Assets = append(item.Assets, a)
		}
	}
	data, err := json.MarshalIndent(libraryFile{LibraryItem: item, Node: node.PortableDividerCopy(doc.Tokens)}, "", "  ")
	if err != nil {
		return LibraryItem{}, err
	}
	if len(data) > MaxLibraryNode {
		return LibraryItem{}, fmt.Errorf("this section is too large for the library (%d KB at most)", MaxLibraryNode>>10)
	}
	// Publish metadata only when all its files exist. On failure, only clean
	// up leaves specifically created by this operation.
	var created []string
	for _, a := range item.Assets {
		file := base + "assets/" + id + "/" + a
		if err := s.Store.WriteFile(ctx, root, file, assets[a]); err != nil {
			return LibraryItem{}, errors.Join(err, s.removeCreated(ctx, root, created))
		}
		created = append(created, file)
	}
	if err := s.Store.WriteFile(ctx, root, base+"items/"+id+".json", data); err != nil {
		return LibraryItem{}, errors.Join(err, s.removeCreated(ctx, root, created))
	}
	return item, nil
}

// InsertFromLibrary copies assets without rewriting the project's other files.
func (s *Service) InsertFromLibrary(ctx context.Context, dir, id string) (design.Node, error) {
	s.libraryMu.Lock()
	defer s.libraryMu.Unlock()
	defer s.lockProject(dir)()
	files, err := s.libraryItems(ctx)
	if err != nil {
		return design.Node{}, err
	}
	f, ok := readLibraryFile(id+".json", files[id+".json"])
	if !ok {
		return design.Node{}, ErrLibraryItem
	}
	l, _, assets, err := s.assetState(ctx, dir)
	if err != nil {
		return design.Node{}, err
	}
	node, created, err := s.copyLibraryAssets(ctx, l, f, assets, false)
	if err != nil {
		if cleanup := s.removeCreated(ctx, dir, created); cleanup != nil {
			s.assetsChanged(context.WithoutCancel(ctx), dir)
			return design.Node{}, errors.Join(err, cleanup)
		}
		return design.Node{}, err
	}
	if len(created) > 0 {
		s.assetsChanged(context.WithoutCancel(ctx), dir)
	}
	return node, nil
}

// copyLibraryAssets runs under the library and project locks. The caller
// owns compensation for the exact leaves returned, even on partial failure.
func (s *Service) copyLibraryAssets(ctx context.Context, l project.Layout, f libraryFile, assets map[string][]byte, requireComplete bool) (design.Node, []string, error) {
	carried, err := s.Store.ReadTree(ctx, filepath.Join(s.Library, "assets", f.ID))
	if err != nil {
		return design.Node{}, nil, err
	}
	renames := map[string]string{}
	type candidate struct {
		name string
		data []byte
	}
	var add []candidate
	seen := map[string]bool{}
	taken := make([]string, 0, len(assets))
	for n := range assets {
		taken = append(taken, strings.ToLower(n))
	}
	names := f.Assets
	if requireComplete {
		names = design.NodeAssets(f.Node)
	}
	for _, a := range names {
		data, ok := carried[a]
		if requireComplete && (!ok || !slices.Contains(f.Assets, a)) {
			return design.Node{}, nil, fmt.Errorf("%w: missing carried file %q", ErrLibraryItem, a)
		}
		if !ok || seen[a] {
			continue
		}
		seen[a] = true
		old, exists := assets[a]
		reuse := exists && bytes.Equal(old, data)
		if reuse && !requireComplete {
			continue
		}
		safe, err := AssetName(a, nil)
		if err != nil {
			return design.Node{}, nil, err
		}
		if err := checkAsset(path.Ext(safe), data); err != nil {
			return design.Node{}, nil, fmt.Errorf("%s: %w", a, err)
		}
		if strings.HasPrefix(safe, "icon-") && path.Ext(safe) == ".svg" {
			if err := checkIconSVG(data); err != nil {
				return design.Node{}, nil, err
			}
		}
		if !reuse {
			add = append(add, candidate{a, data})
		}
	}
	var created []string
	for _, a := range add {
		to, err := s.createAsset(ctx, l, a.name, a.data, taken)
		if err != nil {
			return design.Node{}, created, err
		}
		taken = append(taken, to)
		created = append(created, "design/assets/"+to)
		if to != a.name {
			renames[a.name] = to
		}
	}
	return design.RenameAssets(f.Node.PortableDividerCopy(design.Tokens{}), renames), created, nil
}

// RemoveFromLibrary drops only the requested item and its listed media.
func (s *Service) RemoveFromLibrary(ctx context.Context, id string) error {
	s.libraryMu.Lock()
	defer s.libraryMu.Unlock()
	files, err := s.libraryItems(ctx)
	if err != nil {
		return err
	}
	f, ok := readLibraryFile(id+".json", files[id+".json"])
	if !ok {
		return ErrLibraryItem
	}
	root, base := filepath.Dir(s.Library), filepath.Base(s.Library)+"/"
	if err := s.Store.RemoveFile(ctx, root, base+"items/"+id+".json"); err != nil {
		return err
	}
	var carried []string
	for _, a := range f.Assets {
		carried = append(carried, base+"assets/"+id+"/"+a)
	}
	return s.removeCreated(ctx, root, carried)
}

func (s *Service) removeCreated(ctx context.Context, root string, names []string) error {
	ctx = context.WithoutCancel(ctx)
	var result error
	for _, name := range names {
		if err := s.Store.RemoveFile(ctx, root, name); err != nil && !errors.Is(err, fs.ErrNotExist) {
			result = errors.Join(result, err)
		}
	}
	return result
}
