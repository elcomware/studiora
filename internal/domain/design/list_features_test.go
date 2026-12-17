package design

import (
	"strings"
	"testing"
)

func TestFeatureListNoLostStateWhenModeChanges(t *testing.T) {
	d := load(t, "simple")
	feature := Node{Type: NodeList, Props: map[string]string{"featureList": "true"}, Children: []Node{
		{Type: NodeListItem, Props: map[string]string{"text": "Standard support", "featureState": "included"}},
		{Type: NodeListItem, Props: map[string]string{"text": "Priority delivery", "featureState": "excluded", "itemMarker": "star"}},
		{Type: NodeListItem, Props: map[string]string{"text": "Imported reports", "featureState": "partial"}},
	}}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, feature)
	if e := d.Validate(); e == nil || !strings.Contains(e.Error(), "requires schema") {
		t.Fatalf("unprotected feature state: %v", e)
	}
	d = d.ForWrite()
	if d.Schema != 6 || d.Validate() != nil || d.CheckReadableSchema() != nil {
		t.Fatalf("unsupported protected feature mode: %d %v", d.Schema, d.Validate())
	}
	if !feature.FeatureListActive() || feature.ShowsItemMarkers() {
		t.Fatal("feature state must take visual priority over an old decorative override")
	}
	feature.Props["ordered"] = "true"
	if feature.FeatureListActive() || feature.Children[1].FeatureState() != "excluded" || d.Validate() != nil {
		t.Fatal("ordered mode lost saved intent or became invalid")
	}
	delete(feature.Props, "ordered")
	feature.Props["listInlineSeparator"] = "dot"
	if feature.FeatureListActive() || !feature.Children[2].HasFeatureState() {
		t.Fatal("inline display did not keep a dormant state")
	}
	delete(feature.Props, "listInlineSeparator")
	delete(feature.Props, "featureList")
	if feature.FeatureListActive() || !feature.ShowsItemMarkers() {
		t.Fatal("turning off availability did not restore ordinary markers")
	}
	feature.Children[2].Props["featureState"] = "unknown"
	if d.Validate() == nil || feature.Children[2].HasFeatureState() {
		t.Fatal("unsupported state escaped the allowlist")
	}
}

func TestFeatureStatusTextUsesTheAuthoredLanguage(t *testing.T) {
	row := Node{Type: NodeListItem, Props: map[string]string{"featureState": "partial"}}
	for lang, want := range map[string]string{"en": "Partly included", "fr-CA": "Partiellement inclus", "FR": "Partiellement inclus", "es-ES": "Incluido en parte"} {
		if got := row.FeatureStatusText(lang); got != want {
			t.Fatalf("%s: got %q want %q", lang, got, want)
		}
	}
	row.Props["featureState"] = "excluded"
	if got := row.FeatureStatusText("en"); got != "Not included" {
		t.Fatalf("negative state needs meaningful words: %q", got)
	}
}
