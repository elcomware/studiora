package writercheckpoint

import (
	"crypto/rand"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"reflect"
	"runtime"
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

const demoKey = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
const otherKey = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"

func writing(g uint64) design.WriterCheckpoint {
	return design.WriterCheckpoint{Schema: 1, Generation: g, Anchor: design.WriterAnchor{Path: "page:p/0", Revision: 2, Digest: demoKey, Shape: otherKey},
		Plain: "Stored only on this computer", Rich: "Stored <strong>only</strong> on this computer"}
}
func TestPersistsOneOwnerOnlySlotAcrossOpen(t *testing.T) {
	path := filepath.Join(t.TempDir(), "private")
	s := &Store{Dir: path}
	if list, err := s.List(demoKey); err != nil || len(list) != 0 {
		t.Fatalf("uninitialized read: %v %v", list, err)
	}
	if _, err := os.Stat(path); !errors.Is(err, fs.ErrNotExist) {
		t.Fatalf("list initialized on disk: %v", err)
	}
	id := rand.Text()
	for _, g := range []uint64{1, 3, 5} {
		if err := s.Put(demoKey, id, writing(g)); err != nil {
			t.Fatal(err)
		}
	}
	folder := filepath.Join(path, demoKey)
	entries, err := os.ReadDir(folder)
	if err != nil || len(entries) != 1 {
		t.Fatalf("wanted 1 recovery entry: %v %v", entries, err)
	}
	f, err := entries[0].Info()
	if err != nil {
		t.Fatal(err)
	}
	if runtime.GOOS != "windows" && f.Mode().Perm() != 0600 {
		t.Fatalf("permissions: %v", f.Mode())
	}
	copy := &Store{Dir: path}
	saved, err := copy.Read(demoKey, id)
	if err != nil || !reflect.DeepEqual(saved, writing(5)) {
		t.Fatalf("reopen: %+v %v", saved, err)
	}
	list, err := copy.List(demoKey)
	if err != nil || !reflect.DeepEqual(list, []design.WriterCopy{{Session: id, Generation: 5}}) {
		t.Fatalf("metadata: %+v %v", list, err)
	}
	if _, err = copy.Read(otherKey, id); !errors.Is(err, fs.ErrNotExist) {
		t.Fatalf("wrong project can read slot: %v", err)
	}
	if err = copy.Clear(demoKey, id, 3); err == nil {
		t.Fatal("stale clear accepted")
	}
	if err = copy.Put(demoKey, id, writing(4)); err == nil {
		t.Fatal("stale write accepted")
	}
	if err = copy.Clear(demoKey, id, 5); err != nil {
		t.Fatal(err)
	}
	if _, err = copy.Read(demoKey, id); !errors.Is(err, fs.ErrNotExist) {
		t.Fatalf("did not discard exact copy: %v", err)
	}
}
func TestRefusesTraversalUnsafeRichAndUntrustedOnDiskBytes(t *testing.T) {
	path := filepath.Join(t.TempDir(), "private")
	s := &Store{Dir: path}
	id := rand.Text()
	good := writing(1)
	if err := s.Put(demoKey, id, good); err != nil {
		t.Fatal(err)
	}
	if err := s.Put("../outside", id, writing(2)); err == nil {
		t.Fatal("malformed namespace accepted")
	}
	bad := writing(2)
	bad.Rich = "<div>Stored only on this computer</div>"
	if err := s.Put(demoKey, id, bad); err == nil {
		t.Fatal("malformed writing accepted")
	}
	if got, err := s.Read(demoKey, id); err != nil || !reflect.DeepEqual(got, good) {
		t.Fatalf("bad write affected primary copy: %v %v", got, err)
	}
	broken := rand.Text()
	if err := os.WriteFile(filepath.Join(path, demoKey, broken+".json"), []byte(strings.Repeat("x", 513<<10)), 0600); err != nil {
		t.Fatal(err)
	}
	if list, err := s.List(demoKey); err != nil || len(list) != 1 || list[0].Session != id {
		t.Fatalf("damaged slot leaked into metadata %v %v", list, err)
	}
}
