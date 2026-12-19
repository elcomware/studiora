package design

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"
)

func writerFixture(t *testing.T) (Document, string) {
	t.Helper()
	d := load(t, "simple")
	// Put the remaining original nodes after a uniquely positioned paragraph.
	d.Pages[0].Nodes = append([]Node{{Type: NodeParagraph, Props: map[string]string{"text": "Original text"}}}, d.Pages[0].Nodes...)
	return d, "page:" + d.Pages[0].ID + "/0"
}
func recorder(t *testing.T, d Document, path string) WriterCheckpoint {
	t.Helper()
	a, err := d.WriterAnchor(path)
	if err != nil {
		t.Fatal(err)
	}
	return WriterCheckpoint{Schema: 1, Generation: 2, Anchor: a, Plain: "Recovered paragraph", Rich: "<strong>Recovered</strong> paragraph"}
}
func TestWriterCheckpointOnlyPreviewsValidatedCopy(t *testing.T) {
	d, path := writerFixture(t)
	draft := recorder(t, d, path)
	before, _ := json.Marshal(d)
	review, err := d.ReviewWriterCheckpoint(draft)
	if err != nil || review.Design == nil {
		t.Fatalf("could not preview the exact target: %v", err)
	}
	if got := review.Design.Pages[0].Nodes[0].Prop("rich"); got != draft.Rich {
		t.Fatalf("lost formatting: %q", got)
	}
	if review.Design.Revision != d.Revision || review.Plain != draft.Plain {
		t.Fatal("review advanced revision or hid plain copy")
	}
	after, _ := json.Marshal(d)
	if string(before) != string(after) {
		t.Fatal("preview mutated primary input")
	}
	if review.Design == &d {
		t.Fatal("expected detached design")
	}
}
func TestWriterCheckpointMakesChangedOrNewerLocationCopyOnly(t *testing.T) {
	d, path := writerFixture(t)
	draft := recorder(t, d, path)
	d.Pages[0].Nodes[0].Props = map[string]string{"text": "Someone else wrote this"}
	review, err := d.ReviewWriterCheckpoint(draft)
	if err != nil || review.Design != nil || review.Plain != draft.Plain {
		t.Fatalf("unsafe review of changed node: %+v %v", review, err)
	}
	d.Pages[0].Nodes[0].Props = map[string]string{"text": "Original text"}
	d.Revision++
	review, err = d.ReviewWriterCheckpoint(draft)
	if err != nil || review.Design != nil || review.Plain != draft.Plain {
		t.Fatalf("unsafe review of newer primary: %+v %v", review, err)
	}
}
func TestWriterCheckpointRefusesNonCanonicalOrNonTextTarget(t *testing.T) {
	d, path := writerFixture(t)
	for _, bad := range []string{path + "0", path + "/", path + "/-1", "page:missing/0", "other:home/0", "page:home"} {
		if _, err := d.WriterAnchor(bad); !errors.Is(err, ErrWriterCheckpoint) {
			t.Errorf("accepted %q: %v", bad, err)
		}
	}
	d.Pages[0].Nodes[0] = Node{Type: NodeGroup}
	if _, err := d.WriterAnchor(path); !errors.Is(err, ErrWriterCheckpoint) {
		t.Errorf("accepted non text: %v", err)
	}
}
func TestWriterCheckpointValidationRejectsMarkupMismatchBoundsAndFutureSchema(t *testing.T) {
	d, path := writerFixture(t)
	for _, mutate := range []func(*WriterCheckpoint){
		func(r *WriterCheckpoint) { r.Rich = "<div>Recovered paragraph</div>" },
		func(r *WriterCheckpoint) { r.Plain = "Different words" },
		func(r *WriterCheckpoint) { r.Plain = strings.Repeat("x", 513<<10) },
		func(r *WriterCheckpoint) { r.Schema++ },
		func(r *WriterCheckpoint) { r.Anchor.Digest = "nonsense" },
	} {
		draft := recorder(t, d, path)
		mutate(&draft)
		if err := draft.Validate(); !errors.Is(err, ErrWriterCheckpoint) {
			t.Fatalf("accepted unsupported checkpoint: %v", err)
		}
		if v, err := d.ReviewWriterCheckpoint(draft); v.Design != nil || err == nil {
			t.Fatalf("invalid support became preview: %+v %v", v, err)
		}
	}
}

func TestWriterCheckpointRecoversAnExactColourWithoutWritingToThePrimary(t *testing.T) {
	d, path := writerFixture(t)
	draft := recorder(t, d, path)
	draft.Schema = 2
	draft.Rich = `<span data-color="custom-285179">Recovered</span> paragraph`
	// Decode the stored record as a new process would; this also checks
	// the existing storage shape rather than bypassing its JSON boundary.
	raw, err := json.Marshal(draft)
	if err != nil {
		t.Fatal(err)
	}
	raw = append(raw[:len(raw)-1], []byte(`,"colours":[{"slug":"custom-285179","name":"#285179","value":"#285179"}]}`)...)
	if err := json.Unmarshal(raw, &draft); err != nil {
		t.Fatal(err)
	}
	review, err := d.ReviewWriterCheckpoint(draft)
	if err != nil || review.Design == nil {
		t.Fatalf("could not recover exact ink on the still unchanged words: %v", err)
	}
	got, ok := review.Design.Tokens.Color("custom-285179")
	if !ok || got.Value != "#285179" || review.Design.Pages[0].Nodes[0].Prop("rich") != draft.Rich {
		t.Fatalf("lost the colour or its selected words: %+v", got)
	}
	if _, ok := d.Tokens.Color("custom-285179"); ok {
		t.Fatal("review added a colour to the primary document")
	}
	d.Tokens.Colors = append(d.Tokens.Colors, Color{Slug: "custom-285179", Name: "Existing", Value: "#700000"})
	conflict, err := d.ReviewWriterCheckpoint(draft)
	if err != nil || conflict.Design != nil || conflict.Plain != draft.Plain {
		t.Fatalf("a changed palette should give a copy-only review, got %+v / %v", conflict, err)
	}
}

func TestWriterCheckpointCannotUseColoursToChangeUnrelatedPaletteEntries(t *testing.T) {
	d, path := writerFixture(t)
	for name, mutate := range map[string]func(*WriterCheckpoint){
		"unused":                     func(r *WriterCheckpoint) { r.Rich = "" },
		"wrong value for slug":       func(r *WriterCheckpoint) { r.Colours[0].Value = "#bbbbbb" },
		"invalid duplicate slug":     func(r *WriterCheckpoint) { r.Colours = append(r.Colours, r.Colours[0]) },
		"custom name":                func(r *WriterCheckpoint) { r.Colours[0].Name = "Different" },
		"legacy record with entries": func(r *WriterCheckpoint) { r.Schema = 1 },
		"existing slug": func(r *WriterCheckpoint) {
			r.Colours[0].Slug = "accent"
			r.Rich = `<span data-color="accent">Recovered</span> paragraph`
		},
	} {
		t.Run(name, func(t *testing.T) {
			draft := recorder(t, d, path)
			draft.Schema = 2
			draft.Rich = `<span data-color="custom-285179">Recovered</span> paragraph`
			draft.Colours = []Color{{Slug: "custom-285179", Name: "#285179", Value: "#285179"}}
			mutate(&draft)
			if err := draft.Validate(); !errors.Is(err, ErrWriterCheckpoint) {
				t.Fatalf("accepted unsupported colour checkpoint: %v", err)
			}
		})
	}
}
