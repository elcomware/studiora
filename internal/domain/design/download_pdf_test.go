package design

import (
	"strings"
	"testing"
)

func TestSelectedPDFRequiresAProtectedDownloadSchema(t *testing.T) {
	d := load(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeDownloadList, Props: map[string]string{"downloadSelection": `["cover.png","guide.pdf"]`}})
	if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "PDF download requires schema 13") {
		t.Fatalf("want protected PDF schema, got %v", err)
	}
	got := d.ForWrite()
	if got.Schema != 13 || got.Validate() != nil || got.CheckReadableSchema() != nil {
		t.Fatalf("PDF was not safely promoted: schema %d, %v", got.Schema, got.Validate())
	}
	d.Pages[0].Nodes[len(d.Pages[0].Nodes)-1].Props["downloadSelection"] = `["cover.png"]`
	if d.ForWrite().Schema != DownloadListSchemaVersion {
		t.Fatal("ordinary image lists should not upgrade to PDF schema")
	}
	if got.ForWrite().Schema != 13 {
		t.Fatal("an existing version floor disappeared")
	}
}
