package desktop

import (
	"encoding/json"
	"os"

	"studiora/internal/domain/design"
)

// CreateTemp picks a fresh, owner-only file; do not overwrite any file in the
// directory the user chose. Return only after contents are flushed and closed.
func writeRecoveryCopy(dir string, doc design.Document) (string, error) {
	f, err := os.CreateTemp(dir, "studiora-recovery-*.json")
	if err != nil {
		return "", err
	}
	path := f.Name()
	defer func() {
		if f != nil {
			_ = f.Close()
			_ = os.Remove(path)
		}
	}()
	w := json.NewEncoder(f)
	w.SetIndent("", "  ")
	if err := w.Encode(doc); err != nil {
		return "", err
	}
	if err := f.Sync(); err != nil {
		return "", err
	}
	if err := f.Close(); err != nil {
		return "", err
	}
	f = nil
	return path, nil
}
