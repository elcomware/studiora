package addons

import (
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

// A licence is kept as <id>.licence.json, and its place on a key beside it as
// <id>.key.json.
const (
	licenceExt = ".licence.json"
	placeExt   = ".key.json"
)

// licenceID is the form of licence ids, which name files here.
var licenceID = regexp.MustCompile(`^[a-z0-9][a-z0-9_-]{0,63}$`)

func (s *Set) licenceFile(id, ext string) string { return filepath.Join(s.Licences, id+ext) }

// SaveLicence implements ports.AddOnStore.
func (s *Set) SaveLicence(data []byte, place *ports.LicencePlace) (addon.Licence, error) {
	computer, err := s.ComputerCode()
	if err != nil {
		return addon.Licence{}, err
	}
	licence, err := addon.ReadLicence(data, computer, s.Keys)
	if err != nil {
		return addon.Licence{}, err
	}
	if !licenceID.MatchString(licence.ID) {
		return addon.Licence{}, fmt.Errorf("%w: licence %q", addon.ErrDamaged, licence.ID)
	}
	return licence, s.change(func() error {
		// The place goes first: a licence without it could never be given back.
		if place != nil {
			key, err := json.Marshal(place)
			if err == nil {
				err = replaceFile(s.licenceFile(licence.ID, placeExt), key)
			}
			if err != nil {
				return err
			}
		}
		return replaceFile(s.licenceFile(licence.ID, licenceExt), data)
	})
}

// RemoveLicence implements ports.AddOnStore. The packs stay, unused.
func (s *Set) RemoveLicence(id string) error {
	if !licenceID.MatchString(id) {
		return ports.ErrNoLicence
	}
	return s.change(func() error {
		for _, ext := range []string{licenceExt, placeExt} {
			if err := os.Remove(s.licenceFile(id, ext)); err != nil && !errors.Is(err, fs.ErrNotExist) {
				return err
			}
		}
		return nil
	})
}

// SavePack implements ports.AddOnStore. A pack no licence covers is kept
// too: a renewed or added licence may.
func (s *Set) SavePack(data []byte) (addon.Manifest, error) {
	files, _, err := openPack(data)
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

// Place implements ports.AddOnStore.
func (s *Set) Place(licence string) (ports.LicencePlace, bool) {
	var place ports.LicencePlace
	if !licenceID.MatchString(licence) {
		return place, false
	}
	data, err := os.ReadFile(s.licenceFile(licence, placeExt))
	if err != nil || json.Unmarshal(data, &place) != nil {
		return ports.LicencePlace{}, false
	}
	return place, place.Key != "" && place.Install != ""
}

// LicenceFiles implements ports.AddOnStore.
func (s *Set) LicenceFiles() [][]byte {
	defer s.hold()()
	var out [][]byte
	for _, licence := range s.licences {
		if data, err := os.ReadFile(s.licenceFile(licence.ID, licenceExt)); err == nil {
			out = append(out, data)
		}
	}
	return out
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
