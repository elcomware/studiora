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
