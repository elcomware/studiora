package design

import (
	"strings"
	"testing"
)

const experimentalGridSchema = 3

func gridWithGeometryForSchemaTests() Node {
	cell := blankGridSlot()
	cell.Props["gridColumnSpan"] = "2"
	cell.Children = []Node{{Type: NodeParagraph, Props: map[string]string{"text": "Native magazine layout"}}}
	return fixtureGridSlots("2", "1", cell, blankGridSlot())
}

func TestGridGeometrySelectsProtectedFormatButLegacyStaysUnchanged(t *testing.T) {
	for _, sc := range []string{"page", "part", "template", "private"} {
		t.Run(sc, func(t *testing.T) {
			d := load(t, "simple")
			if legacy := d.ForWrite(); legacy.Schema != SchemaVersion {
				t.Fatalf("ordinary document was upgraded to %d", legacy.Schema)
			}
			item := gridWithGeometryForSchemaTests()
			switch sc {
			case "page":
				d.Pages[0].Nodes = append(d.Pages[0].Nodes, item)
			case "part":
				d.Parts[0].Nodes = append(d.Parts[0].Nodes, item)
			case "template":
				d.Templates[0].Nodes = append(d.Templates[0].Nodes, item)
			default:
				d.Schema = EditorTraySchemaVersion
				d.EditorTray = []HeldSectionContent{{ID: "g-held", PageID: d.Pages[0].ID, Body: Node{Type: NodeGroup,
					Props: map[string]string{"sectionSlot": "body"}, Children: []Node{item}}}}
			}
			if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "geometry requires schema") {
				t.Fatalf("legacy version accepted geometry without explicit protection: %v", err)
			}
			d = d.ForWrite()
			if d.Schema != experimentalGridSchema || d.CheckReadableSchema() != nil || d.Validate() != nil {
				t.Fatalf("protected document invalid: schema %d, read %v, validate %v", d.Schema, d.CheckReadableSchema(), d.Validate())
			}
			p := d.PublishedDesign()
			if len(p.EditorTray) != 0 || p.Validate() != nil {
				t.Fatalf("public projection invalid or retained private content: %v", p.Validate())
			}
			want := experimentalGridSchema
			if sc == "private" {
				want = SchemaVersion
			}
			if p.Schema != want || d.Schema != experimentalGridSchema {
				t.Fatalf("public/project schemas %d/%d, expected %d/%d", p.Schema, d.Schema, want, experimentalGridSchema)
			}
		})
	}
}

func TestGridGeometryValidationProtectsNonblankCoveredContent(t *testing.T) {
	d := load(t, "simple")
	bad := gridWithGeometryForSchemaTests()
	bad.Children[1].Props["anchor"] = "keep-this"
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, bad)
	err := d.ForWrite().Validate()
	if err == nil || !strings.Contains(err.Error(), "covered slot") {
		t.Fatalf("the authored anchor was silently hidden: %v", err)
	}
}

func TestUnknownGridSchemasStayBlocked(t *testing.T) {
	d := load(t, "simple")
	d.Schema = 999
	if d.CheckReadableSchema() == nil || d.ForWrite().Schema != 999 || d.PublishedDesign().Schema != 999 {
		t.Fatal("an unknown future format was swallowed")
	}
}

func TestGridGeometryWithPrivateTrayRetainsPublicPlacementNotTray(t *testing.T) {
	d := load(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, gridWithGeometryForSchemaTests())
	d.EditorTray = []HeldSectionContent{{ID: "kept-private", PageID: d.Pages[0].ID, Body: testTrayBody()}}
	d = d.ForWrite()
	if d.Schema != experimentalGridSchema || d.Validate() != nil {
		t.Fatalf("cannot combine supported editor features: schema %d, %v", d.Schema, d.Validate())
	}
	p := d.PublishedDesign()
	if p.Schema != experimentalGridSchema || p.EditorTray != nil || p.Validate() != nil || len(d.EditorTray) != 1 {
		t.Fatalf("published projection changed public geometry or private data: schema %d, %v", p.Schema, p.Validate())
	}
}
