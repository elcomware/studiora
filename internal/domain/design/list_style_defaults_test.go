package design

import (
	"bytes"
	"encoding/json"
	"reflect"
	"strings"
	"testing"
)

func TestListStyleDefaultsAreOptInPrivateAndKeepSchemaFloor(t *testing.T) {
	base := load(t, "simple")
	catalog := withListStylesJSON(t, base, listStylesJSON).ForWrite()
	if catalog.Schema != 14 || catalog.Validate() != nil {
		t.Fatal("test needs valid named styles under schema 14")
	}
	draft := withListStylesJSON(t, catalog, `{"listStyleDefaults":{"bullets":"notice-lists"}}`)
	if err := draft.Validate(); err == nil || !strings.Contains(err.Error(), "list style defaults require schema 15") {
		t.Fatalf("new data must be protected from older editors: %v", err)
	}
	saved := draft.ForWrite()
	if saved.Schema != 15 || saved.Validate() != nil {
		t.Fatalf("opt-in not safely protected: %d %v", saved.Schema, saved.Validate())
	}
	b, err := json.Marshal(saved)
	if err != nil || !bytes.Contains(b, []byte(`"listStyleDefaults":{"bullets":"notice-lists"}`)) {
		t.Fatalf("did not preserve opt-in: %v\n%s", err, b)
	}
	if got := saved.PublishedDesign(); !reflect.DeepEqual(got, base) {
		t.Fatalf("private default altered public projection: %v", got.Schema)
	}
	cleared := withListStylesJSON(t, withListStylesJSON(t, saved, `{"listStyleDefaults":null}`), `{"listStyleDefaults":{}}`).ForWrite()
	if cleared.Schema != 15 || cleared.Validate() != nil {
		t.Fatalf("clearing opt-in removed schema guard: %d %v", cleared.Schema, cleared.Validate())
	}
	if raw, err := json.Marshal(cleared); err != nil || bytes.Contains(raw, []byte("listStyleDefaults")) {
		t.Fatalf("empty private setting should not be serialized: %v", err)
	}
	if ordinary := withListStylesJSON(t, catalog, `{"listStyleDefaults":{}}`).ForWrite(); ordinary.Schema != 14 {
		t.Fatal("empty opt-in caused an unnecessary version bump")
	}
}

func TestListStyleDefaultsRejectMissingOrWrongNativeKindAndKeepOtherPublishedFields(t *testing.T) {
	base := load(t, "simple")
	base.Pages[0].Nodes = append(base.Pages[0].Nodes, Node{Type: NodeDownloadList, Props: map[string]string{"downloadSelection": `["guide.pdf"]`}})
	base = base.ForWrite()
	catalog := withListStylesJSON(t, base, listStylesJSON)
	for _, raw := range []string{`{"listStyleDefaults":{"bullets":"missing"}}`, `{"listStyleDefaults":{"numbers":"notice-lists"}}`} {
		if err := withListStylesJSON(t, catalog, raw).ForWrite().Validate(); err == nil || !strings.Contains(err.Error(), "matching saved list style") {
			t.Errorf("invalid default accepted %s: %v", raw, err)
		}
	}
	d := withListStylesJSON(t, catalog, `{"listStyleDefaults":{"bullets":"notice-lists"}}`).ForWrite()
	if lowered := d.PublishedDesign(); lowered.Schema != 13 || lowered.Validate() != nil || !reflect.DeepEqual(lowered, base) {
		t.Fatalf("unrelated PDF floor changed: %d %v", lowered.Schema, lowered.Validate())
	}
	future := withListStylesJSON(t, d, `{"schema":999}`)
	if future.ForWrite().Schema != 999 || future.PublishedDesign().Schema != 999 || future.CheckReadableSchema() == nil {
		t.Fatal("unknown future schema was flattened")
	}
}
