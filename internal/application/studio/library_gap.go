package studio

import (
	"context"
	"errors"
	"fmt"
	"path"

	"studiora/internal/ports"
)

// CommitLibrarySectionAtGap applies a library section to one gap in an exact
// saved revision. It never appends on conflict. Unlike InsertFromLibrary,
// the caller does not have to accept a returned node after media is copied.
func (s *Service) CommitLibrarySectionAtGap(ctx context.Context, dir, id, pageID string, index, revision int) (SaveResult, error) {
	s.libraryMu.Lock()
	defer s.libraryMu.Unlock()
	defer s.lockProject(dir)()

	l, original, err := s.assetDocument(ctx, dir)
	if err != nil {
		return SaveResult{}, err
	}
	if original.Revision != revision {
		return SaveResult{}, ports.ErrConflict
	}
	files, err := s.libraryItems(ctx)
	if err != nil {
		return SaveResult{}, err
	}
	item, ok := readLibraryFile(id+".json", files[id+".json"])
	if !ok || !item.Node.IsOrdinarySection() {
		return SaveResult{}, ErrLibraryItem
	}
	if _, ok := original.WithLibrarySectionAtGap(pageID, index, item.Node); !ok {
		return SaveResult{}, fmt.Errorf("%w: section gap changed", ports.ErrConflict)
	}
	assets, err := s.Store.ReadTree(ctx, l.Assets())
	if err != nil {
		return SaveResult{}, err
	}
	node, created, err := s.copyLibraryAssets(ctx, l, item, assets, true)
	nocancel := context.WithoutCancel(ctx)
	if err != nil {
		if cleanup := s.removeCreated(nocancel, dir, created); cleanup != nil {
			s.assetsChanged(nocancel, dir)
			return SaveResult{}, errors.Join(err, cleanup)
		}
		return SaveResult{}, err
	}
	proposed, eligible := original.WithLibrarySectionAtGap(pageID, index, node)
	if !eligible {
		err = fmt.Errorf("%w: section gap changed", ports.ErrConflict)
		return SaveResult{}, errors.Join(err, s.removeCreated(nocancel, dir, created))
	}
	saved, err := s.saveDesign(ctx, dir, proposed)
	if len(created) != 0 {
		if err != nil {
			// A store may lose the acknowledgement after a write. Never
			// remove any files unless a fresh read proves them unused.
			current, readErr := s.Designs.LoadDesign(nocancel, l)
			if readErr != nil {
				err = errors.Join(err, readErr)
			} else {
				var unused []string
				for _, rel := range created {
					if current.AssetUses(path.Base(rel)) == 0 {
						unused = append(unused, rel)
					}
				}
				err = errors.Join(err, s.removeCreated(nocancel, dir, unused))
			}
		}
		s.assetsChanged(nocancel, dir)
	}
	return saved, err
}
