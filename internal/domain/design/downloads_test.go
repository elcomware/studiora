package design

import (
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strings"
	"testing"
)

func TestDownloadSelectionIsOrderedExplicitAndBounded(t *testing.T) {
	for _, raw := range []string{"", "[]", " [ ] "} {
		got, err := ParseDownloadSelection(raw)
		if err != nil || len(got) > 0 {
			t.Fatalf("%q => %v; %v", raw, got, err)
		}
	}
	want := []string{"z-map.png", "a-guide.jpeg", "map_2.jpg"}
	got, err := ParseDownloadSelection(`["z-map.png", "a-guide.jpeg", "map_2.jpg"]`)
	if err != nil || !slices.Equal(got, want) {
		t.Fatalf("selection=%v %v; want %v", got, err, want)
	}
	tooMany := make([]string, MaxDownloadSelectionFiles+1)
	for i := range tooMany {
		tooMany[i] = fmt.Sprintf("photo-%d.png", i)
	}
	many, err := json.Marshal(tooMany)
	if err != nil {
		t.Fatal(err)
	}
	for _, bad := range []string{
		string(many),
		`["map.png","map.png"]`, `["../map.png"]`, `["files/map.png"]`, `["https://site.test/map.png"]`, `["map.svg"]`, `["UPPER.PNG"]`, `["a..b.png"]`,
		`["map.png",null]`, `["map.png"]{}`, `null`, `{}`, `["map.png",true]`, `["a.png", ""]`, `["map.png\\0"]`,
		strings.Repeat(" ", MaxDownloadSelectionBytes+1) + `[]`,
	} {
		if found, err := ParseDownloadSelection(bad); !errors.Is(err, ErrDownloadSelection) || found != nil {
			t.Errorf("bad selection %q => %v %v", bad, found, err)
		}
	}
}

func TestDownloadFilenameAcceptsOnlyCanonicalFlatRasterKeys(t *testing.T) {
	for _, name := range []string{"map.png", "0.jpg", "map-a.jpeg", "map_1.jpg", "a" + strings.Repeat("x", 63) + ".png"} {
		if !DownloadFilename(name) {
			t.Errorf("rejected %q", name)
		}
	}
	for _, name := range []string{"", ".png", "a.svg", "../a.png", "a..b.png", "A.png", "file.png\n", "a/b.jpg", "a\\b.jpg", "a:" + strings.Repeat("b", 3) + ".jpg", strings.Repeat("b", 65) + ".jpg"} {
		if DownloadFilename(name) {
			t.Errorf("accepted %q", name)
		}
	}
}

func TestDownloadNodeRequiresSchemaTenAndCannotSmuggleOtherInputs(t *testing.T) {
	d := load(t, "simple")
	node := Node{Type: NodeType("download-list"), Props: map[string]string{"downloadSelection": `["site-plan.png","updated-map.jpg"]`}}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, node)
	if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "download list requires schema 10") {
		t.Fatalf("version guard missing: %v", err)
	}
	ready := d.ForWrite()
	if ready.Schema != 10 || ready.CheckReadableSchema() != nil || ready.Validate() != nil {
		t.Fatalf("opt-in version=%d validation=%v", ready.Schema, ready.Validate())
	}
	node.Props["downloadSelection"] = `["../secret.jpg"]`
	if err := ready.Validate(); err == nil || !strings.Contains(err.Error(), "invalid download selection") {
		t.Fatalf("unsafe references stored: %v", err)
	}
	node.Props["downloadSelection"] = ""
	node.Props["url"] = "https://someone.test/download"
	if err := ready.Validate(); err == nil {
		t.Fatal("the managed download list accepted an unrelated external URL")
	}
	delete(node.Props, "url")
	ready.Pages[0].Nodes = ready.Pages[0].Nodes[:len(ready.Pages[0].Nodes)-1]
	if next := ready.ForWrite(); next.Schema != 10 || next.Validate() != nil {
		t.Fatalf("download node removal downgraded schema: %#v", next)
	}
}

func TestDownloadButtonHasOneDestinationAndAManagedFile(t *testing.T) {
	button := func(props map[string]string) error {
		d := load(t, "simple")
		props["text"] = "Get it"
		d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeButton, Props: props})
		doc := d.ForWrite()
		if !doc.UsesDownloadLists() || doc.Schema != AuthoringControlsSchemaVersion {
			t.Errorf("%v: schema %d does not protect the file", props, doc.Schema)
		}
		return doc.Validate()
	}
	if err := button(map[string]string{"download": "guide.pdf", "downloadOpen": "true"}); err != nil {
		t.Error(err)
	}
	for _, bad := range []map[string]string{
		{"download": "../guide.pdf"}, {"download": "guide.exe"}, {"download": "guide.pdf", "url": "https://example.com"},
		{"download": "guide.pdf", "downloadOpen": "yes"},
	} {
		if button(bad) == nil {
			t.Errorf("accepted %v", bad)
		}
	}
}

func TestDownloadLabelsStandInForFileNames(t *testing.T) {
	list := func(labels string) Node {
		return Node{Type: NodeDownloadList, Props: map[string]string{"downloadLabels": labels}}
	}
	n := list(`{"guide.pdf":"Season guide"}`)
	if n.DownloadLabel("guide.pdf") != "Season guide" || n.DownloadLabel("map.png") != "map.png" {
		t.Error("a file shows the wrong words")
	}
	for _, bad := range []string{`[]`, `{"guide.pdf":""}`, `{"../x.pdf":"No"}`, `{"guide.pdf":3}`, `{"guide.pdf":"a\nb"}`,
		`{"guide.pdf":"` + strings.Repeat("a", 201) + `"}`} {
		if _, err := list(bad).DownloadLabels(); !errors.Is(err, ErrDownloadLabels) {
			t.Errorf("accepted %s", bad)
		}
	}
}
