package design

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestScrollToTopAppearancePersistence(t *testing.T) {
	for _, appearance := range []string{"rounded-square", "outline"} {
		d := load(t, "simple")
		d.Tokens.ScrollToTop = true
		d.Tokens.ScrollToTopStyle = appearance
		if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "requires schema 26") {
			t.Fatalf("untagged %s accepted: %v", appearance, err)
		}
		d = d.ForWrite()
		data, err := json.Marshal(d)
		if err != nil {
			t.Fatal(err)
		}
		var reopened Document
		if err := json.Unmarshal(data, &reopened); err != nil {
			t.Fatal(err)
		}
		if err := reopened.Validate(); err != nil || reopened.Schema != 26 || reopened.Tokens.ScrollToTopStyle != appearance || reopened.PublishedDesign().Schema != 26 {
			t.Fatalf("appearance did not survive publication and readback: %v", err)
		}
		reopened.Tokens.ScrollToTop = false
		reopened.Tokens.ScrollToTopStyle = ""
		if reopened.ForWrite().Schema != 26 {
			t.Fatal("disabling the button downgraded the authored document")
		}
	}
	d := load(t, "simple")
	d.Tokens.ScrollToTop = true
	d.Tokens.ScrollToTopStyle = "not-a-preset"
	if err := d.ForWrite().Validate(); err == nil || !strings.Contains(err.Error(), "tokens.scrollToTopStyle") {
		t.Fatalf("unknown preset accepted: %v", err)
	}
}
