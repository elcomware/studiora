package fsstore

import (
	"context"
	"errors"
	"io"
	"io/fs"
	"os"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

// WriteDownloadMedia stores an already validated raster upload exclusively.
// This never grants permission to include the file in a public export.
func (s *Store) WriteDownloadMedia(ctx context.Context, l project.Layout, name string, data []byte) error {
	if !design.DownloadFilename(name) {
		return fs.ErrInvalid
	}
	return writeNewFile(ctx, l.Root, "design/downloads/"+name, data, 0600)
}

// ListDownloadMedia observes only the separate download directory. It never
// enumerates ordinary design assets recursively or creates missing folders.
// Names alone are not permission to publish or proof the content is valid.
func (s *Store) ListDownloadMedia(ctx context.Context, l project.Layout) (map[string]ports.MediaInfo, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	out := map[string]ports.MediaInfo{}
	root, err := downloadMediaRoot(l)
	if errors.Is(err, fs.ErrNotExist) {
		return out, nil
	}
	if err != nil {
		return nil, err
	}
	defer root.Close()
	entries, err := fs.ReadDir(root.FS(), ".")
	if err != nil {
		return nil, err
	}
	for _, e := range entries {
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		if !design.DownloadFilename(e.Name()) || !e.Type().IsRegular() {
			continue
		}
		info, err := root.Lstat(e.Name())
		if err != nil {
			return nil, err
		}
		if info.Mode().IsRegular() {
			out[e.Name()] = ports.MediaInfo{Size: info.Size(), Modified: info.ModTime()}
		}
	}
	return out, nil
}

var errDownloadChanged = errors.New("the selected download changed while preparing the export")

// OpenDownloadMedia opens a single explicitly requested regular file and
// verifies the metadata seen by the caller. Its Close reports changes noted
// during the stream. The caller must honor that error before publishing.
func (s *Store) OpenDownloadMedia(ctx context.Context, l project.Layout, name string, expected ports.MediaInfo) (io.ReadCloser, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	if !design.DownloadFilename(name) {
		return nil, fs.ErrNotExist
	}
	root, err := downloadMediaRoot(l)
	if err != nil {
		return nil, err
	}
	release := true
	defer func() {
		if release {
			_ = root.Close()
		}
	}()
	before, err := root.Lstat(name)
	if err != nil {
		return nil, err
	}
	if !before.Mode().IsRegular() {
		return nil, fs.ErrNotExist
	}
	if !matchesDownload(before, expected) {
		return nil, errDownloadChanged
	}
	file, err := root.Open(name)
	if err != nil {
		return nil, err
	}
	opened, err := file.Stat()
	if err != nil || !os.SameFile(before, opened) || !matchesDownload(opened, expected) {
		_ = file.Close()
		if err != nil {
			return nil, err
		}
		return nil, errDownloadChanged
	}
	release = false
	return &downloadReadCloser{file: file, root: root, name: name, before: before, expected: expected}, nil
}

func downloadMediaRoot(l project.Layout) (*os.Root, error) {
	root, err := openTree(l.Root)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	design, err := realChildRoot(root, "design")
	if err != nil {
		return nil, err
	}
	defer design.Close()
	return realChildRoot(design, "downloads")
}

func matchesDownload(info fs.FileInfo, expected ports.MediaInfo) bool {
	return info.Mode().IsRegular() && info.Size() == expected.Size && info.ModTime().Equal(expected.Modified)
}

type downloadReadCloser struct {
	file     *os.File
	root     *os.Root
	name     string
	before   fs.FileInfo
	expected ports.MediaInfo
}

func (r *downloadReadCloser) Read(dst []byte) (int, error) { return r.file.Read(dst) }

func (r *downloadReadCloser) Close() error {
	open, openErr := r.file.Stat()
	path, pathErr := r.root.Lstat(r.name)
	closed := errors.Join(r.file.Close(), r.root.Close())
	if openErr != nil || pathErr != nil || !os.SameFile(open, r.before) || !os.SameFile(path, r.before) ||
		!matchesDownload(open, r.expected) || !matchesDownload(path, r.expected) {
		return errors.Join(errDownloadChanged, closed)
	}
	return closed
}
