package archive

import (
	"archive/zip"
	"bytes"
	"context"
	"io"
	"os"
	"path/filepath"
	"strings"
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

func TestIncompleteStreamDoesNotPublishOrReplaceAnArchive(t *testing.T) {
	parent := t.TempDir()
	dest := filepath.Join(parent, "acme.zip")
	if err := os.WriteFile(dest, []byte("keep existing"), 0o600); err != nil {
		t.Fatal(err)
	}
	b := export.Bundle{
		Root:  "acme",
		Media: map[string]export.MediaRef{"acme/assets/clip.mp4": {Name: "clip.mp4", Size: 100}},
		OpenMedia: func(context.Context, string) (io.ReadCloser, error) {
			return io.NopCloser(strings.NewReader("truncated")), nil
		},
	}
	if _, err := (Zip{}).Zip(context.Background(), b, dest); err == nil {
		t.Fatal("incomplete source published")
	}
	if got, err := os.ReadFile(dest); err != nil || string(got) != "keep existing" {
		t.Fatalf("prior export changed: %q, %v", got, err)
	}
	if _, _, err := (Zip{}).Folder(context.Background(), b, parent, false); err == nil {
		t.Fatal("incomplete source published to folder")
	}
	if files, err := os.ReadDir(parent); err != nil || len(files) != 1 {
		t.Fatalf("failed export left output or partial file: %v, %v", files, err)
	}
}

func TestFolderWritesBundleAndNeverOverwrites(t *testing.T) {
	parent := t.TempDir()
	dest, n, err := Zip{}.Folder(context.Background(), bundle, parent, false)
	if err != nil {
		t.Fatal(err)
	}
	if dest != filepath.Join(parent, "acme") || n != int64(len("/* Theme Name: A */")+1) {
		t.Fatalf("dest %s, %d bytes", dest, n)
	}
	got, err := os.ReadFile(filepath.Join(dest, "templates", "index.html"))
	if err != nil || string(got) != "x" {
		t.Fatalf("index.html = %q, %v", got, err)
	}
	entries, _ := os.ReadDir(parent)
	if len(entries) != 1 {
		t.Fatalf("temporary folder left behind: %v", entries)
	}
	// A second export to the same place is refused and changes nothing.
	os.WriteFile(filepath.Join(dest, "mine.txt"), []byte("keep"), 0o644)
	if _, _, err := (Zip{}).Folder(context.Background(), bundle, parent, false); err == nil {
		t.Fatal("wrote over an existing folder")
	}
	if keep, _ := os.ReadFile(filepath.Join(dest, "mine.txt")); string(keep) != "keep" {
		t.Fatal("existing folder changed")
	}
	if entries, _ := os.ReadDir(parent); len(entries) != 1 {
		t.Fatalf("temporary folder left behind after refusal: %v", entries)
	}
}

func TestFolderRefusesBadBundlesAndMissingParent(t *testing.T) {
	parent := t.TempDir()
	for _, b := range []export.Bundle{
		{Kind: export.KindTheme, Root: "acme", Files: map[string][]byte{"other/x": nil}},
		{Kind: export.KindTheme, Root: "../acme", Files: map[string][]byte{"../acme/x": nil}},
		{Kind: export.KindTheme, Root: "acme"},
	} {
		if _, _, err := (Zip{}).Folder(context.Background(), b, parent, false); err == nil {
			t.Errorf("bundle %q %v accepted", b.Root, b.Paths())
		}
	}
	if _, _, err := (Zip{}).Folder(context.Background(), bundle, filepath.Join(parent, "missing"), false); err == nil {
		t.Error("missing parent accepted")
	}
	if entries, _ := os.ReadDir(parent); len(entries) != 0 {
		t.Fatalf("refused exports left files: %v", entries)
	}
}

func TestZipNewNeverReplaces(t *testing.T) {
	dir := t.TempDir()
	dest := filepath.Join(dir, "acme.zip")
	if _, err := (Zip{}).ZipNew(context.Background(), bundle, dest); err != nil {
		t.Fatal(err)
	}
	os.WriteFile(dest, []byte("mine"), 0o644)
	if _, err := (Zip{}).ZipNew(context.Background(), bundle, dest); err == nil {
		t.Fatal("replaced an existing file")
	}
	if got, _ := os.ReadFile(dest); string(got) != "mine" {
		t.Fatal("existing file changed")
	}
	if _, err := (Zip{}).ZipNew(context.Background(), bundle, filepath.Join(dir, "missing", "a.zip")); err == nil {
		t.Fatal("created a missing folder")
	}
}

func TestFolderCreatesTheExportsFolderWhenAsked(t *testing.T) {
	parent := filepath.Join(t.TempDir(), "exports")
	dest, _, err := (Zip{}).Folder(context.Background(), bundle, parent, true)
	if err != nil || dest != filepath.Join(parent, "acme") {
		t.Fatalf("dest %s, %v", dest, err)
	}
}

func TestBundleRequiresPortableNames(t *testing.T) {
	for _, name := range []string{"nested\\file.css", "draft:example.html", "AUX.txt", "draft.", "draft ", "draft\n.html"} {
		b := export.Bundle{Root: "preview", Files: map[string][]byte{"preview/" + name: nil}}
		if err := checkBundle(b); err == nil {
			t.Errorf("non-portable file name accepted: %q", name)
		}
		b = export.Bundle{Root: name, Files: map[string][]byte{name + "/index.html": nil}}
		if err := checkBundle(b); err == nil {
			t.Errorf("non-portable root name accepted: %q", name)
		}
	}
}
