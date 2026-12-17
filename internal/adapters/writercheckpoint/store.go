// Package writercheckpoint stores short-lived editing copies in app config.
// Its per-project namespace cannot be a project, export or preview path.
package writercheckpoint

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"os"
	"runtime"
	"strings"
	"sync"

	"studiora/internal/domain/design"
)

const limit = 512 << 10

var ErrChanged = errors.New("writer checkpoint generation changed")

type Store struct {
	Dir string
	mu  sync.Mutex
}

func private(info fs.FileInfo) bool {
	return runtime.GOOS == "windows" || info.Mode().Perm()&0077 == 0
}

func (s *Store) project(key string, create bool) (*os.Root, error) {
	b, err := hex.DecodeString(key)
	if err != nil || len(b) != 32 || hex.EncodeToString(b) != key {
		return nil, design.ErrWriterCheckpoint
	}
	if create {
		if err := os.MkdirAll(s.Dir, 0700); err != nil {
			return nil, err
		}
	}
	info, err := os.Lstat(s.Dir)
	if err != nil {
		return nil, err
	}
	if !info.IsDir() || !private(info) {
		return nil, design.ErrWriterCheckpoint
	}
	root, err := os.OpenRoot(s.Dir)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	if create {
		if err = root.Mkdir(key, 0700); err != nil && !errors.Is(err, fs.ErrExist) {
			return nil, err
		}
	}
	info, err = root.Lstat(key)
	if err != nil {
		return nil, err
	}
	if !info.IsDir() || !private(info) {
		return nil, design.ErrWriterCheckpoint
	}
	return root.OpenRoot(key)
}

func leaf(session string) (string, error) {
	if len(session) != 26 {
		return "", design.ErrWriterCheckpoint
	}
	for _, letter := range session {
		if !strings.ContainsRune("ABCDEFGHIJKLMNOPQRSTUVWXYZ234567", letter) {
			return "", design.ErrWriterCheckpoint
		}
	}
	return session + ".json", nil
}

func read(root *os.Root, name string) (design.WriterCheckpoint, error) {
	var record design.WriterCheckpoint
	info, err := root.Lstat(name)
	if err != nil {
		return record, err
	}
	if !info.Mode().IsRegular() || !private(info) || info.Size() > limit {
		return record, design.ErrWriterCheckpoint
	}
	f, err := root.Open(name)
	if err != nil {
		return record, err
	}
	defer f.Close()
	body, err := io.ReadAll(io.LimitReader(f, limit+1))
	if err != nil {
		return record, err
	}
	if len(body) > limit || json.Unmarshal(body, &record) != nil || record.Validate() != nil {
		return design.WriterCheckpoint{}, design.ErrWriterCheckpoint
	}
	return record, nil
}

func (s *Store) Read(key, session string) (design.WriterCheckpoint, error) {
	name, err := leaf(session)
	if err != nil {
		return design.WriterCheckpoint{}, err
	}
	root, err := s.project(key, false)
	if err != nil {
		return design.WriterCheckpoint{}, err
	}
	defer root.Close()
	return read(root, name)
}
func (s *Store) List(key string) ([]design.WriterCopy, error) {
	out := []design.WriterCopy{}
	root, err := s.project(key, false)
	if errors.Is(err, fs.ErrNotExist) {
		return out, nil
	}
	if err != nil {
		return nil, err
	}
	defer root.Close()
	names, err := fs.ReadDir(root.FS(), ".")
	if err != nil {
		return nil, err
	}
	for _, f := range names {
		session, ok := strings.CutSuffix(f.Name(), ".json")
		if !ok {
			continue
		}
		if _, err := leaf(session); err != nil {
			continue
		}
		record, err := read(root, f.Name())
		if err != nil {
			continue
		}
		out = append(out, design.WriterCopy{Session: session, Generation: record.Generation})
	}
	return out, nil
}
func (s *Store) Put(key, session string, r design.WriterCheckpoint) error {
	name, err := leaf(session)
	if err != nil {
		return err
	}
	if err = r.Validate(); err != nil {
		return err
	}
	data, err := json.Marshal(r)
	if err != nil {
		return err
	}
	if len(data) > limit {
		return design.ErrWriterCheckpoint
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	root, err := s.project(key, true)
	if err != nil {
		return err
	}
	defer root.Close()
	previous, err := read(root, name)
	if err == nil && previous.Generation >= r.Generation {
		return ErrChanged
	}
	if err != nil && !errors.Is(err, fs.ErrNotExist) {
		return err
	}
	temp := ".pending-" + rand.Text()
	f, err := root.OpenFile(temp, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		return err
	}
	defer root.Remove(temp)
	_, writeErr := f.Write(data)
	if writeErr == nil {
		writeErr = f.Sync()
	}
	if err = errors.Join(writeErr, f.Close()); err != nil {
		return err
	}
	if err = root.Rename(temp, name); err != nil {
		return err
	}
	return syncDir(root)
}
func (s *Store) Clear(key, session string, generation uint64) error {
	name, err := leaf(session)
	if err != nil {
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	root, err := s.project(key, false)
	if err != nil {
		return err
	}
	defer root.Close()
	record, err := read(root, name)
	if err != nil {
		return err
	}
	if record.Generation != generation {
		return ErrChanged
	}
	if err = root.Remove(name); err != nil {
		return err
	}
	return syncDir(root)
}
func syncDir(root *os.Root) error {
	// Windows file flushing is still used above. Directory Sync is not
	// portable there; this does not certify power-loss durability on Windows.
	if runtime.GOOS == "windows" {
		return nil
	}
	f, err := root.Open(".")
	if err != nil {
		return err
	}
	defer f.Close()
	return f.Sync()
}
