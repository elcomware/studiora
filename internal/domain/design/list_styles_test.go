package design

import (
	"bytes"
	"encoding/json"
	"reflect"
	"strings"
	"testing"
)

const listStylesJSON = `{"listStyles":[{"id":"notice-lists","name":"Notice lists","levels":[{"bullets":{"marker":"arrow","color":"accent","align":"optical"}},{"bullets":{"marker":"check"},"numbers":{"numberStyle":"upper-roman"}}]}]}`

func withListStylesJSON(t *testing.T, d Document, raw string) Document {
	t.Helper()
	if err := json.Unmarshal([]byte(raw), &d); err != nil {
		t.Fatal(err)
	}
	return d
}

func TestListStyleCatalogProtectsPrivateSchemaAndNoOrdinaryChange(t *testing.T) {
	base := load(t, "simple")
	if got := base.ForWrite(); !reflect.DeepEqual(got, base) {
		t.Fatal("ordinary design changed")
	}
	raw := withListStylesJSON(t, base, listStylesJSON)
	if err := raw.Validate(); err == nil || !strings.Contains(err.Error(), "list styles require schema 14") {
		t.Fatalf("unguarded list style input was accepted: %v", err)
	}
	saved := raw.ForWrite()
	if saved.Schema != 14 || saved.CheckReadableSchema() != nil || saved.Validate() != nil {
		t.Fatalf("invalid saved style catalog: schema %d %v", saved.Schema, saved.Validate())
	}
	b, err := json.Marshal(saved)
	if err != nil || !bytes.Contains(b, []byte(`"id":"notice-lists"`)) || !bytes.Contains(b, []byte(`"numberStyle":"upper-roman"`)) {
		t.Fatalf("catalog did not round-trip: %v %s", err, b)
	}
	if published := saved.PublishedDesign(); !reflect.DeepEqual(published, base) {
		t.Fatalf("private catalog leaked or changed active design: schema %d", published.Schema)
	}
	again, err := json.Marshal(saved)
	if err != nil || !bytes.Equal(b, again) {
		t.Fatal("render projection mutated the editor doc")
	}
	removed := withListStylesJSON(t, saved, `{"listStyles":[]}`)
	if removed.ForWrite().Schema != 14 {
		t.Fatal("removed style downgraded editor horizon")
	}
	emptyJSON, err := json.Marshal(removed)
	if err != nil || bytes.Contains(emptyJSON, []byte(`"listStyles"`)) {
		t.Fatal("empty catalog unnecessarily retained")
	}
	future := withListStylesJSON(t, saved, `{"schema":999}`)
	if future.ForWrite().Schema != 999 || future.PublishedDesign().Schema != 999 || future.CheckReadableSchema() == nil {
		t.Fatal("catalog erased unknown future guard")
	}
}

func TestListStylesProjectionKeepsSelectedPDFAndExistingContent(t *testing.T) {
	base := load(t, "simple")
	base.Pages[0].Nodes = append(base.Pages[0].Nodes, Node{Type: NodeDownloadList, Props: map[string]string{"downloadSelection": `["guide.pdf"]`}})
	base = base.ForWrite()
	if base.Schema != 13 || base.Validate() != nil {
		t.Fatal("test needs valid PDF-bearing design")
	}
	saved := withListStylesJSON(t, base, listStylesJSON).ForWrite()
	if saved.Schema != 14 {
		t.Fatalf("private catalog missing guard: %d", saved.Schema)
	}
	pub := saved.PublishedDesign()
	if pub.Schema != 13 || pub.Validate() != nil || !reflect.DeepEqual(pub, base) {
		t.Fatalf("PDF floor or design changed on publish: %d %v", pub.Schema, pub.Validate())
	}
}

func TestListStyleCatalogRejectsUnsafeOrAmbiguousMetadata(t *testing.T) {
	base := load(t, "simple")
	cases := []struct{ title, raw, want string }{
		{"bad id", strings.Replace(listStylesJSON, "notice-lists", "../no", 1), "invalid id"},
		{"blank name", strings.Replace(listStylesJSON, "Notice lists", "   ", 1), "name"},
		{"control name", strings.Replace(listStylesJSON, "Notice lists", `Notice\u0007 lists`, 1), "name"},
		{"overlong name", strings.Replace(listStylesJSON, "Notice lists", strings.Repeat("é", 65), 1), "name"},
		{"missing color", strings.Replace(listStylesJSON, "accent", "unknown-token", 1), "palette token"},
		{"arbitrary marker", strings.Replace(listStylesJSON, "arrow", "url(test)", 1), "marker"},
		{"arbitrary scale", strings.Replace(listStylesJSON, `"align":"optical"`, `"scale":"100vh"`, 1), "scale"},
		{"invalid alignment combination", strings.Replace(listStylesJSON, "arrow", "square", 1), "alignment"},
		{"number on bullets", strings.Replace(listStylesJSON, `"marker":"check"`, `"numberStyle":"upper-roman"`, 1), "number style"},
		{"empty level", `{"listStyles":[{"id":"one","name":"One","levels":[{"bullets":{}},{}]}]}`, "requires"},
		{"ambiguous root", `{"listStyles":[{"id":"one","name":"One","levels":[{"bullets":{},"numbers":{}}]}]}`, "root"},
		{"duplicate id", `{"listStyles":[{"id":"one","name":"One","levels":[{"bullets":{}}]},{"id":"one","name":"Other","levels":[{"bullets":{}}]}]}`, "duplicate id"},
		{"duplicate name", `{"listStyles":[{"id":"one","name":"Notice","levels":[{"bullets":{}}]},{"id":"two","name":"notice","levels":[{"numbers":{}}]}]}`, "duplicate name"},
		{"too deep", `{"listStyles":[{"id":"one","name":"One","levels":[` + strings.Repeat(`{"bullets":{}},`, 6) + `{"bullets":{}}]}]}`, "six"},
		{"too many", `{"listStyles":[` + strings.Repeat(`{"id":"repeat","name":"Repeat","levels":[{"bullets":{}}]},`, 24) + `{"id":"last","name":"Last","levels":[{"bullets":{}}]}]}`, "24"},
	}
	for _, tc := range cases {
		t.Run(tc.title, func(t *testing.T) {
			got := withListStylesJSON(t, base, tc.raw).ForWrite()
			if err := got.Validate(); err == nil || !strings.Contains(err.Error(), tc.want) {
				t.Fatalf("want %q, got %v", tc.want, err)
			}
		})
	}
}
