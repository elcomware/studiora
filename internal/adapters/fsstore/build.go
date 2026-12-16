package fsstore

import (
	"bytes"
	"context"
	"crypto/sha256"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path"
	"path/filepath"

	"studiora/internal/domain/export"
)

// mediaStamp records an output we wrote successfully. Old records are only
// used while both the source reference and the live file still match.
type mediaStamp struct {
	ref    export.MediaRef
	output os.FileInfo
	hash   [sha256.Size]byte
}

// WriteBuild keeps the mounted CMS directory in place. It replaces changed
// files atomically, then prunes only paths owned by the managed output.
func (s *Store) WriteBuild(ctx context.Context, dir string, b export.Bundle) error {
	paths := b.Paths()
	keepFiles, keepDirs := map[string]bool{}, map[string]bool{}
	for _, p := range paths {
		if !SafeRel(p) || keepFiles[p] {
			return fmt.Errorf("unsafe or duplicate path %q", p)
		}
		keepFiles[p] = true
		for d := path.Dir(p); d != "."; d = path.Dir(d) {
			keepDirs[d] = true
		}
	}
	target := filepath.Base(dir)
	build := filepath.Dir(dir)
	state := filepath.Dir(build)
	if !filepath.IsAbs(dir) || !SafeRel(target) || !filepath.IsLocal(target) ||
		filepath.Base(build) != "build" || filepath.Base(state) != ".studiora" ||
		filepath.Clean(dir) != dir {
		return fmt.Errorf("tree replacement requires a managed build folder: %q", dir)
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	projectRoot, err := openTree(filepath.Dir(state))
	if err != nil {
		return err
	}
	defer projectRoot.Close()
	root, err := openDirectory(projectRoot, ".studiora/build/"+target, true)
	if err != nil {
		return err
	}
	defer root.Close()
	s.buildMediaMu.Lock()
	prior := s.buildMedia[dir]
	s.buildMediaMu.Unlock()
	next := make(map[string]mediaStamp, len(b.Media))
	for _, p := range paths {
		if err := ctx.Err(); err != nil {
			return err
		}
		name := filepath.FromSlash(p)
		if ref, ok := b.Media[p]; ok {
			stamp, err := syncBuildMedia(ctx, root, name, b, p, ref, prior[p])
			if err != nil {
				return err
			}
			next[p] = stamp
			continue
		}
		if old, err := readRootRegular(root, name); err == nil && bytes.Equal(old, b.Files[p]) {
			continue
		}
		if err := writeRootAtomic(root, name, b.Files[p]); err != nil {
			return err
		}
	}
	var stale []string
	err = fs.WalkDir(root.FS(), ".", func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if err := ctx.Err(); err != nil {
			return err
		}
		if p == "." {
			return nil
		}
		if d.IsDir() {
			if !keepDirs[p] {
				stale = append(stale, p)
				return fs.SkipDir
			}
		} else if !keepFiles[p] {
			stale = append(stale, p)
		}
		return nil
	})
	if err != nil {
		return err
	}
	for i := len(stale) - 1; i >= 0; i-- {
		if err := ctx.Err(); err != nil {
			return err
		}
		if err := root.RemoveAll(filepath.FromSlash(stale[i])); err != nil {
			return err
		}
	}
	s.rememberBuildMedia(dir, next)
	return nil
}

func syncBuildMedia(ctx context.Context, root *os.Root, name string, b export.Bundle, path string,
	ref export.MediaRef, prior mediaStamp) (mediaStamp, error) {
	old, err := root.Lstat(name)
	owned := err == nil && old.Mode().IsRegular() && prior.output != nil &&
		old.Size() == prior.output.Size() && old.ModTime().Equal(prior.output.ModTime()) && os.SameFile(old, prior.output)
	if owned && prior.ref.Name == ref.Name && prior.ref.Size == ref.Size && prior.ref.Modified.Equal(ref.Modified) {
		return prior, nil
	}
	now := mediaStamp{ref: ref}
	err = writeRootStream(root, name, func(w io.Writer) (bool, error) {
		hash := sha256.New()
		if _, err := b.WriteFile(ctx, path, io.MultiWriter(w, hash)); err != nil {
			return false, err
		}
		copy(now.hash[:], hash.Sum(nil))
		if err := ctx.Err(); err != nil {
			return false, err
		}
		return !owned || now.hash != prior.hash, nil
	})
	if err != nil {
		return mediaStamp{}, err
	}
	now.output, err = root.Lstat(name)
	if err != nil {
		return mediaStamp{}, err
	}
	return now, nil
}

// Keep recent build fingerprints bounded; a cold build safely streams sources.
func (s *Store) rememberBuildMedia(dir string, stamps map[string]mediaStamp) {
	s.buildMediaMu.Lock()
	defer s.buildMediaMu.Unlock()
	if len(stamps) == 0 {
		delete(s.buildMedia, dir)
		return
	}
	if s.buildMedia == nil {
		s.buildMedia = map[string]map[string]mediaStamp{}
	}
	if _, exists := s.buildMedia[dir]; !exists && len(s.buildMedia) >= 8 {
		for old := range s.buildMedia {
			delete(s.buildMedia, old)
			break
		}
	}
	s.buildMedia[dir] = stamps
}
