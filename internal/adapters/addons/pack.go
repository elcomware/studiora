package addons

import (
	"archive/zip"
	"bytes"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"strings"

	"studiora/internal/domain/addon"
)

const (
	maxPackFiles = 5000
	maxPackBytes = 256 << 20
)

var errTooLarge = errors.New("the add-on is too large")

// readPack reads a whole pack into memory, so that what was checked is what
// is used, whatever happens to the file afterwards. The archive reads from
// that memory too.
func readPack(file string) (map[string][]byte, *zip.Reader, error) {
	info, err := os.Stat(file)
	if err != nil {
		return nil, nil, err
	}
	if info.Size() > maxPackBytes {
		return nil, nil, errTooLarge
	}
	data, err := os.ReadFile(file)
	if err != nil {
		return nil, nil, err
	}
	return openPack(data)
}

func openPack(data []byte) (map[string][]byte, *zip.Reader, error) {
	archive, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return nil, nil, fmt.Errorf("%w: %v", addon.ErrDamaged, err)
	}
	files, err := unzip(archive)
	return files, archive, err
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
			return nil, errTooLarge
		}
		files[entry.Name] = data
	}
	return files, nil
}
