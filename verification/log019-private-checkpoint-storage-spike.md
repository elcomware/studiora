# LOG-019: detached owner-only rolling checkpoints and hard-process proof

Disposable Linux, Go 1.26.12, synthetic content only. Four expected red failures then storage tests green. Per-session atomic rolling replacement tested with owner-only file mode, reopen, full concurrent reads, bounded content and exact generation compare on clear. Regular suite with killed child passed 20 times; race-enabled suite passed. The test terminates its own fixture process only after observing successful private file and parent-directory sync. On reopen the latest acknowledged checkpoint still held exact plain and bold text; synthetic primary bytes were unchanged. This does not test an actual hardware power cut, portable filesystem durability, or simultaneous reuse of the same random session ID by different processes.

Not connected to Studio/native writer, History/Review or a product source ref. Use application's private data scoped to project plus random session and integrate the separately tested ordering queue; do not use a public/preview route. Clear only after successful explicit Apply or Discard for that session/generation. If fsync fails after rename, re-read the exact record before retry; a failure does not prove the new record is absent. Existing graceful SIGTERM/recovery remains unchanged. Resolve older saved revisions conservatively: preview read-only, never relabel previous data as current, and allow bounded copy/compare instead of overwriting a different node at the same path.

## local.go
```go
package checkpoint

import (
	"bytes"
	"crypto/rand"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"os"
	"runtime"
	"strings"
	"sync"
)

var ErrStale = errors.New("checkpoint changed")
var ErrInvalid = errors.New("invalid checkpoint")

const recordLimit = 512 << 10

type Record struct {
	Schema       int    `json:"schema"`
	Generation   uint64 `json:"generation"`
	BaseRevision uint64 `json:"baseRevision"`
	Target       string `json:"target"`
	Plain        string `json:"plain"`
	Rich         string `json:"rich"`
}

// Detached local-device adapter. A random ID belongs to one live writer.
// The caller serializes requests for the same ID; per-instance locking
// protects concurrent operations from the adapter's own service.
type Store struct {
	root *os.Root
	mu   sync.Mutex
}

func Open(path string) (*Store, error) {
	if err := os.MkdirAll(path, 0700); err != nil {
		return nil, err
	}
	info, err := os.Lstat(path)
	if err != nil {
		return nil, err
	}
	if !info.IsDir() || runtime.GOOS != "windows" && info.Mode().Perm()&0077 != 0 {
		return nil, ErrInvalid
	}
	root, err := os.OpenRoot(path)
	if err != nil {
		return nil, err
	}
	return &Store{root: root}, nil
}
func (s *Store) Close() error { return s.root.Close() }

func leaf(id string) (string, error) {
	if len(id) != 26 {
		return "", ErrInvalid
	}
	for _, c := range id {
		if !strings.ContainsRune("ABCDEFGHIJKLMNOPQRSTUVWXYZ234567", c) {
			return "", ErrInvalid
		}
	}
	return id + ".json", nil
}
func valid(r Record) bool {
	return r.Schema == 1 && r.Generation > 0 && r.Target != "" && len(r.Target) <= 512 &&
		len(r.Plain)+len(r.Rich) <= recordLimit
}
func (s *Store) Read(id string) (Record, error) {
	name, err := leaf(id)
	if err != nil {
		return Record{}, err
	}
	return s.read(name)
}
func (s *Store) read(name string) (Record, error) {
	info, err := s.root.Lstat(name)
	if err != nil {
		return Record{}, err
	}
	if !info.Mode().IsRegular() || runtime.GOOS != "windows" && info.Mode().Perm()&0077 != 0 ||
		info.Size() > recordLimit {
		return Record{}, ErrInvalid
	}
	file, err := s.root.Open(name)
	if err != nil {
		return Record{}, err
	}
	defer file.Close()
	data, err := io.ReadAll(io.LimitReader(file, recordLimit+1))
	if err != nil {
		return Record{}, err
	}
	var r Record
	if len(data) > recordLimit || json.Unmarshal(data, &r) != nil || !valid(r) {
		return Record{}, ErrInvalid
	}
	return r, nil
}
func (s *Store) dirSync() error {
	f, err := s.root.Open(".")
	if err != nil {
		return err
	}
	defer f.Close()
	return f.Sync()
}
func (s *Store) Put(id string, r Record) error {
	name, err := leaf(id)
	if err != nil {
		return err
	}
	if !valid(r) {
		return ErrInvalid
	}
	var buf bytes.Buffer
	if err = json.NewEncoder(&buf).Encode(r); err != nil {
		return err
	}
	if buf.Len() > recordLimit {
		return ErrInvalid
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	prior, err := s.read(name)
	if err == nil && prior.Generation >= r.Generation {
		return ErrStale
	}
	if err != nil && !errors.Is(err, fs.ErrNotExist) {
		return err
	}
	temp := ".pending-" + rand.Text()
	file, err := s.root.OpenFile(temp, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		return err
	}
	defer s.root.Remove(temp)
	_, writeErr := file.Write(buf.Bytes())
	if writeErr == nil {
		writeErr = file.Sync()
	}
	if closeErr := file.Close(); writeErr != nil || closeErr != nil {
		return errors.Join(writeErr, closeErr)
	}
	if err = s.root.Rename(temp, name); err != nil {
		return err
	}
	// If this reports a sync error, the new content may still be visible.
	// A caller must re-read the sequence before deciding whether to retry.
	return s.dirSync()
}
func (s *Store) Clear(id string, generation uint64) error {
	name, err := leaf(id)
	if err != nil {
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	r, err := s.read(name)
	if err != nil {
		return err
	}
	if generation != r.Generation {
		return ErrStale
	}
	if err = s.root.Remove(name); err != nil {
		return err
	}
	return s.dirSync()
}
```

## local_test.go
```go
package checkpoint

import (
	"crypto/rand"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"reflect"
	"runtime"
	"strings"
	"testing"
)

func record(g uint64) Record {
	return Record{Schema: 1, Generation: g, BaseRevision: 5, Target: "page:home/0",
		Plain: fmt.Sprintf("draft %d", g), Rich: fmt.Sprintf("<strong>draft %d</strong>", g)}
}

func TestOwnerOnlyCheckpointReplacesOneSlotAndReopens(t *testing.T) {
	path := filepath.Join(t.TempDir(), "checkpoints")
	st, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	id := rand.Text()
	for _, n := range []uint64{1, 2, 3} {
		if err := st.Put(id, record(n)); err != nil {
			t.Fatal(err)
		}
	}
	if err := st.Close(); err != nil {
		t.Fatal(err)
	}
	files, err := os.ReadDir(path)
	if err != nil || len(files) != 1 {
		t.Fatalf("expected exactly 1 slot: %v, %v", files, err)
	}
	info, err := files[0].Info()
	if err != nil {
		t.Fatal(err)
	}
	if runtime.GOOS != "windows" && info.Mode().Perm() != 0600 {
		t.Fatalf("file mode %v", info.Mode())
	}
	reopened, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	defer reopened.Close()
	got, err := reopened.Read(id)
	if err != nil || !reflect.DeepEqual(got, record(3)) {
		t.Fatalf("reopen: %+v %v", got, err)
	}
}

func TestOldClearOrOverwriteCannotEraseNewerOrOtherSession(t *testing.T) {
	st, err := Open(filepath.Join(t.TempDir(), "checkpoints"))
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	a, b := rand.Text(), rand.Text()
	if err := st.Put(a, record(1)); err != nil {
		t.Fatal(err)
	}
	if err := st.Put(b, record(2)); err != nil {
		t.Fatal(err)
	}
	if err := st.Put(a, record(3)); err != nil {
		t.Fatal(err)
	}
	if err := st.Clear(a, 1); !errors.Is(err, ErrStale) {
		t.Fatalf("stale clear: %v", err)
	}
	if err := st.Put(a, record(1)); !errors.Is(err, ErrStale) {
		t.Fatalf("stale write: %v", err)
	}
	if err := st.Clear(a, 3); err != nil {
		t.Fatal(err)
	}
	if _, err := st.Read(a); !errors.Is(err, fs.ErrNotExist) {
		t.Fatalf("confirmed remove: %v", err)
	}
	if got, err := st.Read(b); err != nil || got.Generation != 2 {
		t.Fatalf("other session was changed: %+v %v", got, err)
	}
}

func TestInvalidPathsOrPayloadLeaveExistingCheckpointUntouched(t *testing.T) {
	root := t.TempDir()
	path := filepath.Join(root, "checkpoints")
	st, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	id := rand.Text()
	good := record(1)
	if err := st.Put(id, good); err != nil {
		t.Fatal(err)
	}
	bad := record(2)
	bad.Plain = strings.Repeat("a", 2<<20)
	if err := st.Put(id, bad); !errors.Is(err, ErrInvalid) {
		t.Fatalf("oversized record: %v", err)
	}
	if err := st.Put("../shadow", record(2)); !errors.Is(err, ErrInvalid) {
		t.Fatalf("malformed session: %v", err)
	}
	if _, err := os.Stat(filepath.Join(root, "shadow.json")); !errors.Is(err, fs.ErrNotExist) {
		t.Fatalf("escaped root: %v", err)
	}
	if got, err := st.Read(id); err != nil || !reflect.DeepEqual(got, good) {
		t.Fatalf("invalid replacement changed checkpoint: %+v %v", got, err)
	}
}

func TestReaderNeverSeesPartialReplacement(t *testing.T) {
	path := filepath.Join(t.TempDir(), "checkpoints")
	writer, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	defer writer.Close()
	reader, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	defer reader.Close()
	id := rand.Text()
	if err := writer.Put(id, record(1)); err != nil {
		t.Fatal(err)
	}
	done := make(chan error, 1)
	go func() {
		for g := uint64(2); g < 20; g++ {
			if err := writer.Put(id, record(g)); err != nil {
				done <- err
				return
			}
		}
		done <- nil
	}()
	for i := 0; i < 80; i++ {
		got, err := reader.Read(id)
		if err != nil || !reflect.DeepEqual(got, record(got.Generation)) {
			t.Fatalf("partial replacement: %+v %v", got, err)
		}
	}
	if err := <-done; err != nil {
		t.Fatal(err)
	}
}
```

## hard_stop_test.go
```go
package checkpoint

import (
	"bufio"
	"crypto/rand"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestReadLastSyncedCheckpointAfterChildTermination(t *testing.T) {
	if runtimeCase := os.Getenv("CHECKPOINT_TEST_CHILD"); runtimeCase == "1" {
		return
	}
	base := t.TempDir()
	primary := filepath.Join(base, "site.json")
	original := "{ \"revision\": 7, \"body\": \"unchanged\" }\n"
	if err := os.WriteFile(primary, []byte(original), 0600); err != nil {
		t.Fatal(err)
	}
	id := rand.Text()
	path := filepath.Join(base, "private-recovery")
	// Self-exec the test executable on a synthetic project only. It is
	// deliberately terminated after observing the successful commit signal.
	cmd := exec.Command(os.Args[0], "-test.run=^TestLocalCheckpointChild$")
	cmd.Env = append(os.Environ(), "CHECKPOINT_TEST_CHILD=1", "CHECKPOINT_TEST_PATH="+path, "CHECKPOINT_TEST_ID="+id)
	pipe, err := cmd.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	cmd.Stderr = os.Stderr
	if err = cmd.Start(); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if cmd.ProcessState == nil {
			_ = cmd.Process.Kill()
			_ = cmd.Wait()
		}
	})
	ready := make(chan bool, 1)
	go func() {
		r := bufio.NewScanner(pipe)
		for r.Scan() {
			if strings.TrimSpace(r.Text()) == "checkpoint persisted" {
				ready <- true
				return
			}
		}
		ready <- false
	}()
	select {
	case ok := <-ready:
		if !ok {
			t.Fatal("child exited before private checkpoint")
		}
	case <-time.After(4 * time.Second):
		t.Fatal("child checkpoint timed out")
	}
	if err = cmd.Process.Kill(); err != nil {
		t.Fatal(err)
	}
	var exit *exec.ExitError
	if err = cmd.Wait(); !errors.As(err, &exit) {
		t.Fatalf("expected killed fixture: %v", err)
	}
	if raw, err := os.ReadFile(primary); err != nil || string(raw) != original {
		t.Fatalf("primary bytes changed: %v", err)
	}
	st, err := Open(path)
	if err != nil {
		t.Fatal(err)
	}
	defer st.Close()
	got, err := st.Read(id)
	if err != nil || got.Generation != 2 || got.Plain != "draft 2" || got.Rich != "<strong>draft 2</strong>" {
		t.Fatalf("last complete plain+rich recovery lost: %+v %v", got, err)
	}
}
func TestLocalCheckpointChild(t *testing.T) {
	if os.Getenv("CHECKPOINT_TEST_CHILD") != "1" {
		t.Skip("helper subprocess")
	}
	st, err := Open(os.Getenv("CHECKPOINT_TEST_PATH"))
	if err != nil {
		t.Fatal(err)
	}
	id := os.Getenv("CHECKPOINT_TEST_ID")
	if err := st.Put(id, record(1)); err != nil {
		t.Fatal(err)
	}
	if err := st.Put(id, record(2)); err != nil {
		t.Fatal(err)
	}
	fmt.Println("checkpoint persisted")
	time.Sleep(10 * time.Second)
}
```
