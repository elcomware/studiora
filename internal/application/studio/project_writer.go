package studio

import (
	"path/filepath"
	"runtime"
	"strings"
	"sync"
)

type projectWriter struct {
	mu   sync.Mutex
	refs int
}

// lockProject serializes the same project's mutations without blocking other
// projects. Keep the entry until the last waiting operation releases it.
func (s *Service) lockProject(dir string) func() {
	key, err := filepath.Abs(dir)
	if err != nil {
		key = filepath.Clean(dir)
	}
	if real, err := filepath.EvalSymlinks(key); err == nil {
		key = real
	}
	if runtime.GOOS == "windows" {
		key = strings.ToLower(key)
	}
	s.projectMu.Lock()
	if s.projectWriters == nil {
		s.projectWriters = make(map[string]*projectWriter)
	}
	lock := s.projectWriters[key]
	if lock == nil {
		lock = &projectWriter{}
		s.projectWriters[key] = lock
	}
	lock.refs++
	s.projectMu.Unlock()
	lock.mu.Lock()
	return func() {
		lock.mu.Unlock()
		s.projectMu.Lock()
		lock.refs--
		if lock.refs == 0 {
			delete(s.projectWriters, key)
		}
		s.projectMu.Unlock()
	}
}
