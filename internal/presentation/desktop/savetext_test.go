package desktop

import (
	"os"
	"path/filepath"
	"testing"
)

func TestSaveTextNumbersInsteadOfReplacing(t *testing.T) {
	dir := t.TempDir()
	api := &API{Dialogs: chosenRecoveryDir(dir)}
	for _, step := range []struct{ text, file string }{{"one", "words.csv"}, {"two", "words-2.csv"}, {"one", "words.csv"}} {
		path, err := api.SaveText("Where?", "words.csv", step.text)
		if err != nil || path != filepath.Join(dir, step.file) {
			t.Fatalf("%q went to %s, %v", step.text, path, err)
		}
		if data, _ := os.ReadFile(path); string(data) != step.text {
			t.Fatalf("%s holds %q", path, data)
		}
	}
}

func TestSaveTextTakesOnlyPlainNames(t *testing.T) {
	api := &API{Dialogs: chosenRecoveryDir(t.TempDir())}
	for _, name := range []string{"../words.csv", "a/words.csv", `a\words.csv`, "words.sh", ".csv", "", "c:words.csv"} {
		if path, err := api.SaveText("Where?", name, "text"); err == nil {
			t.Errorf("%q was written to %s", name, path)
		}
	}
}
