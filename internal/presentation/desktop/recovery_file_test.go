package desktop

import (
	"encoding/json"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestAlternateRecoveryNeverReplacesAnExistingDesign(t *testing.T) {
	dir := t.TempDir()
	original := filepath.Join(dir, "site.json")
	if err := os.WriteFile(original, []byte("unchanged"), 0600); err != nil {
		t.Fatal(err)
	}
	doc := design.Document{Revision: 9}
	a, err := writeRecoveryCopy(dir, doc)
	if err != nil {
		t.Fatal(err)
	}
	b, err := writeRecoveryCopy(dir, doc)
	if err != nil {
		t.Fatal(err)
	}
	if a == b || filepath.Dir(a) != dir || filepath.Dir(b) != dir {
		t.Fatalf("not separate copies in the selected folder: %s %s", a, b)
	}
	st, err := os.Stat(a)
	if err != nil {
		t.Fatal(err)
	}
	if runtime.GOOS != "windows" && st.Mode().Perm() != 0600 {
		t.Fatalf("recovery permissions = %v", st.Mode().Perm())
	}
	raw, err := os.ReadFile(a)
	if err != nil {
		t.Fatal(err)
	}
	var got design.Document
	if err := json.Unmarshal(raw, &got); err != nil || got.Revision != doc.Revision {
		t.Fatalf("not the exact portable snapshot: %v, revision %d", err, got.Revision)
	}
	raw, err = os.ReadFile(original)
	if err != nil || string(raw) != "unchanged" {
		t.Fatal("alternate recovery changed the primary design")
	}
}

func TestAlternateRecoveryCannotSaveToAMissingFolder(t *testing.T) {
	if path, err := writeRecoveryCopy(filepath.Join(t.TempDir(), "missing"), design.Document{}); err == nil || path != "" {
		t.Fatalf("unexpected success in nonexistent folder: %q, %v", path, err)
	}
}

func TestAlternateRecoveryRejectsFuturePayloadBeforeOpeningAFolderPicker(t *testing.T) {
	path, err := (&API{}).SaveRecoveryElsewhere("Recovery", design.Document{Schema: design.MaxReadableSchemaVersion + 1})
	if path != "" || err == nil || !strings.Contains(err.Error(), "newer Studiora") {
		t.Fatalf("a future payload reached alternate recovery: %q, %v", path, err)
	}
}
