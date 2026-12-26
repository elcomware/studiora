package fsstore

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strings"

	"studiora/internal/domain/addon"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

var _ ports.AddOnSettings = (*Store)(nil)

const maxAddOnSettings = 64 << 10

func checkAddOnSettings(data []byte) error {
	var object map[string]json.RawMessage
	if len(data) > maxAddOnSettings {
		return errors.New("the settings are too long")
	}
	if err := json.Unmarshal(data, &object); err != nil || object == nil {
		return errors.New("the settings are not a JSON object")
	}
	return nil
}

// AddOnSettings implements ports.AddOnSettings. A file that cannot be read is
// an error: leaving it out would export something else than was set up.
func (s *Store) AddOnSettings(_ context.Context, l project.Layout) (map[string]json.RawMessage, error) {
	root, err := openTree(l.AddOns())
	if errors.Is(err, fs.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	defer root.Close()
	entries, err := fs.ReadDir(root.FS(), ".")
	if err != nil {
		return nil, err
	}
	out := map[string]json.RawMessage{}
	for _, entry := range entries {
		id, ok := strings.CutSuffix(entry.Name(), ".json")
		if !ok || !addon.ID.MatchString(id) {
			continue
		}
		data, err := readRootRegular(root, entry.Name())
		if err == nil {
			err = checkAddOnSettings(data)
		}
		if err != nil {
			return nil, fmt.Errorf("read add-ons/%s: %w", entry.Name(), err)
		}
		out[id] = data
	}
	return out, nil
}

// SaveAddOnSettings implements ports.AddOnSettings.
func (s *Store) SaveAddOnSettings(_ context.Context, l project.Layout, id string, data json.RawMessage) error {
	if !addon.ID.MatchString(id) {
		return fmt.Errorf("%q is not the id of an add-on", id)
	}
	root, err := os.OpenRoot(l.Root)
	if err != nil {
		return err
	}
	defer root.Close()
	name := filepath.Join(filepath.Base(l.AddOns()), id+".json")
	if len(data) == 0 {
		if err := root.Remove(name); err != nil && !errors.Is(err, fs.ErrNotExist) {
			return err
		}
		return nil
	}
	if err := checkAddOnSettings(data); err != nil {
		return err
	}
	var text bytes.Buffer
	if err := json.Indent(&text, data, "", "  "); err != nil {
		return err
	}
	text.WriteByte('\n')
	return writeRootAtomic(root, name, text.Bytes())
}
