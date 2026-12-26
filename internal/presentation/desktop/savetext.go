package desktop

import (
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
)

// SaveText writes a text to a folder the user chooses, and returns its path,
// or "" when the user cancels. It never replaces a file: another one of the
// same name gets a number.
func (a *API) SaveText(title, name, text string) (string, error) {
	ext := filepath.Ext(name)
	if name != filepath.Base(name) || strings.ContainsAny(name, `\/:`) || (ext != ".json" && ext != ".csv") || name == ext {
		return "", fmt.Errorf("%q is not a name for a saved text", name)
	}
	dir, err := a.Dialogs.ChooseFolder(title)
	if err != nil || dir == "" {
		return "", err
	}
	for n := 1; ; n++ {
		file := name
		if n > 1 {
			file = fmt.Sprintf("%s-%d%s", strings.TrimSuffix(name, ext), n, ext)
		}
		path := filepath.Join(dir, file)
		f, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o644)
		if errors.Is(err, fs.ErrExist) {
			// The same text again needs no second file.
			if old, readErr := os.ReadFile(path); readErr == nil && string(old) == text {
				return path, nil
			}
			if n < 100 {
				continue
			}
		}
		if err != nil {
			return "", err
		}
		_, err = f.WriteString(text)
		return path, errors.Join(err, f.Close())
	}
}
