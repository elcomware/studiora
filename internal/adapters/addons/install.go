package addons

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"strings"

	"studiora/internal/domain/addon"
	"studiora/internal/ports"
)

var _ ports.AddOnStore = (*Set)(nil)

var computerCode = regexp.MustCompile(`^[0-9a-f]{32}$`)

// ComputerCode implements ports.AddOnStore.
func (s *Set) ComputerCode() (string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	data, err := os.ReadFile(s.Computer)
	if code := strings.TrimSpace(string(data)); err == nil && computerCode.MatchString(code) {
		return code, nil
	}
	if err != nil && !errors.Is(err, fs.ErrNotExist) {
		return "", err
	}
	random := make([]byte, 16)
	_, _ = rand.Read(random)
	code := hex.EncodeToString(random)
	return code, replaceFile(s.Computer, []byte(code+"\n"))
}

// SaveLicence implements ports.AddOnStore.
func (s *Set) SaveLicence(data []byte) (addon.Licence, error) {
	computer, err := s.ComputerCode()
	if err != nil {
		return addon.Licence{}, err
	}
	licence, err := addon.ReadLicence(data, computer, s.Keys)
	if err != nil {
		return addon.Licence{}, err
	}
	return licence, s.change(func() error { return replaceFile(s.Licence, data) })
}

// RemoveLicence implements ports.AddOnStore. The packs stay, unused.
func (s *Set) RemoveLicence() error {
	return s.change(func() error {
		for _, file := range []string{s.Licence, s.place()} {
			if err := os.Remove(file); err != nil && !errors.Is(err, fs.ErrNotExist) {
				return err
			}
		}
		return nil
	})
}

// SavePack implements ports.AddOnStore. A pack the licence does not cover is
// kept too: a renewed licence may.
func (s *Set) SavePack(data []byte) (addon.Manifest, error) {
	archive, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return addon.Manifest{}, fmt.Errorf("%w: %v", addon.ErrDamaged, err)
	}
	files, err := unzip(archive)
	if err != nil {
		return addon.Manifest{}, err
	}
	m, err := addon.VerifyFiles(files, s.Keys)
	if err != nil {
		return addon.Manifest{}, err
	}
	if !version(m.Version) {
		return addon.Manifest{}, fmt.Errorf("%w: version %q", addon.ErrDamaged, m.Version)
	}
	return m, s.change(func() error {
		return replaceFile(filepath.Join(s.Dir, m.ID+"-"+m.Version+Ext), data)
	})
}

// change waits for running packs, writes, and reads everything again.
func (s *Set) change(write func() error) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := write(); err != nil {
		return err
	}
	s.free(context.Background())
	s.read()
	return nil
}

func (s *Set) place() string { return filepath.Join(filepath.Dir(s.Computer), "activation.json") }

// Place implements ports.AddOnStore.
func (s *Set) Place() (ports.LicencePlace, bool) {
	var place ports.LicencePlace
	data, err := os.ReadFile(s.place())
	if err != nil || json.Unmarshal(data, &place) != nil {
		return ports.LicencePlace{}, false
	}
	return place, place.Key != "" && place.Install != ""
}

// SavePlace implements ports.AddOnStore.
func (s *Set) SavePlace(place ports.LicencePlace) error {
	data, err := json.Marshal(place)
	if err != nil {
		return err
	}
	return replaceFile(s.place(), data)
}

// replaceFile writes a file only its owner can read, whole or not at all.
func replaceFile(name string, data []byte) error {
	if err := os.MkdirAll(filepath.Dir(name), 0o755); err != nil {
		return err
	}
	temp, err := os.CreateTemp(filepath.Dir(name), ".tmp-*")
	if err != nil {
		return err
	}
	defer os.Remove(temp.Name())
	_, err = temp.Write(data)
	if err == nil {
		err = temp.Sync()
	}
	if err = errors.Join(err, temp.Close()); err != nil {
		return err
	}
	return os.Rename(temp.Name(), name)
}
