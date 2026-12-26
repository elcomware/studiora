package addons

import (
	"archive/zip"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"strings"

	"studiora/internal/domain/addon"
)

const (
	maxPackFiles = 5000
	maxPackBytes = 256 << 20
)

// readPack reads a whole pack into memory, so that what was checked is what
// is used, whatever happens to the file afterwards.
func readPack(file string) (map[string][]byte, error) {
	archive, err := zip.OpenReader(file)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", addon.ErrDamaged, err)
	}
	defer archive.Close()
	return unzip(&archive.Reader)
}

func unzip(archive *zip.Reader) (map[string][]byte, error) {
	if len(archive.File) > maxPackFiles {
		return nil, errors.New("the add-on holds too many files")
	}
	files, left := map[string][]byte{}, int64(maxPackBytes)
	for _, entry := range archive.File {
		if _, twice := files[entry.Name]; twice || !fs.ValidPath(entry.Name) || strings.Contains(entry.Name, `\`) || !entry.Mode().IsRegular() {
			return nil, fmt.Errorf("%w: %q", addon.ErrDamaged, entry.Name)
		}
		r, err := entry.Open()
		if err != nil {
			return nil, fmt.Errorf("%w: %v", addon.ErrDamaged, err)
		}
		data, err := io.ReadAll(io.LimitReader(r, left+1))
		_ = r.Close()
		if err != nil {
			return nil, fmt.Errorf("%w: %v", addon.ErrDamaged, err)
		}
		if left -= int64(len(data)); left < 0 {
			return nil, errors.New("the add-on is too large")
		}
		files[entry.Name] = data
	}
	return files, nil
}
