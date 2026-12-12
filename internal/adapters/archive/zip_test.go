package archive

import (
	"archive/zip"
	"bytes"
	"context"
	"os"
	"path/filepath"
	"testing"

	"studiora/internal/domain/export"
)

var bundle = export.Bundle{Kind: export.KindTheme, Root: "acme", Files: map[string][]byte{
	"acme/style.css": []byte("/* Theme Name: A */"), "acme/templates/index.html": []byte("x"),
}}

func TestZipWritesBundleUnderRoot(t *testing.T) {
	dest := filepath.Join(t.TempDir(), "out", "acme.zip")
	n, err := Zip{}.Zip(context.Background(), bundle, dest)
	if err != nil {
		t.Fatal(err)
	}
	fi, err := os.Stat(dest)
	if err != nil || fi.Size() != n || fi.Mode().Perm() != 0o644 {
		t.Fatalf("stat %v %v", fi, err)
	}
	zr, err := zip.OpenReader(dest)
	if err != nil {
		t.Fatal(err)
	}
	defer zr.Close()
	var names []string
	for _, f := range zr.File {
		names = append(names, f.Name)
	}
	if len(names) != 2 || names[0] != "acme/style.css" || names[1] != "acme/templates/index.html" {
		t.Fatalf("names = %v", names)
	}
}

func TestZipIsDeterministic(t *testing.T) {
	dir := t.TempDir()
	a, b := filepath.Join(dir, "a.zip"), filepath.Join(dir, "b.zip")
	Zip{}.Zip(context.Background(), bundle, a)
	Zip{}.Zip(context.Background(), bundle, b)
	x, _ := os.ReadFile(a)
	y, _ := os.ReadFile(b)
	if !bytes.Equal(x, y) {
		t.Fatal("same bundle, different zips")
	}
}

func TestZipRefusesFilesOutsideRootAndKeepsOldZip(t *testing.T) {
	dest := filepath.Join(t.TempDir(), "acme.zip")
	os.WriteFile(dest, []byte("good"), 0o644)
	for _, bad := range []string{"other/x", "acme/../x", "x"} {
		b := export.Bundle{Kind: export.KindTheme, Root: "acme", Files: map[string][]byte{bad: nil}}
		if _, err := (Zip{}).Zip(context.Background(), b, dest); err == nil {
			t.Errorf("%s accepted", bad)
		}
	}
	if got, _ := os.ReadFile(dest); string(got) != "good" {
		t.Fatal("existing zip replaced by a failed export")
	}
	if _, err := (Zip{}).Zip(context.Background(), export.Bundle{Root: "acme"}, dest); err == nil {
		t.Fatal("empty bundle accepted")
	}
}
