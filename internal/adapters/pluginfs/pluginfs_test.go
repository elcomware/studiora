package pluginfs

import (
	"os"
	"path/filepath"
	"testing"
	"testing/fstest"
)

func TestExtractIsContentAddressedAndIdempotent(t *testing.T) {
	cache := filepath.Join(t.TempDir(), "cache")
	v1 := fstest.MapFS{"studiora.php": {Data: []byte("<?php // v1")}, "includes/a.php": {Data: []byte("a")}}
	a, err := Extract(v1, cache)
	if err != nil {
		t.Fatal(err)
	}
	if b, _ := os.ReadFile(filepath.Join(a, "includes", "a.php")); string(b) != "a" {
		t.Fatal("not extracted")
	}
	again, _ := Extract(v1, cache)
	if again != a {
		t.Fatal("same content should reuse folder")
	}
	v2 := fstest.MapFS{"studiora.php": {Data: []byte("<?php // v2")}}
	b, _ := Extract(v2, cache)
	if b == a {
		t.Fatal("changed content needs a new folder")
	}
}
