package wordpress

import (
	"io/fs"
	"testing"
)

func TestCompanionEmbedded(t *testing.T) {
	c, err := Companion()
	if err != nil {
		t.Fatal(err)
	}
	b, err := fs.ReadFile(c, "studiora.php")
	if err != nil || HeaderValue(b, "Plugin Name") == "" {
		t.Fatalf("companion main file: %v", err)
	}
}
