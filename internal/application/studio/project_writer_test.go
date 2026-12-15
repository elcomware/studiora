package studio

import (
	"path/filepath"
	"testing"
	"time"
)

func TestProjectWriterSerializesSameProjectWithoutBlockingAnother(t *testing.T) {
	var s Service
	dir, other := t.TempDir(), t.TempDir()
	unlock := s.lockProject(dir)
	same := make(chan struct{})
	distinct := make(chan struct{})
	go func() {
		defer s.lockProject(dir + string(filepath.Separator) + ".")()
		close(same)
	}()
	go func() {
		defer s.lockProject(other)()
		close(distinct)
	}()
	select {
	case <-distinct:
	case <-time.After(5 * time.Second):
		unlock()
		t.Fatal("independent project waited for the first project's lock")
	}
	select {
	case <-same:
		unlock()
		t.Fatal("the same project entered while its lock was held")
	default:
	}
	unlock()
	select {
	case <-same:
	case <-time.After(5 * time.Second):
		t.Fatal("waiting project did not resume after release")
	}
}
