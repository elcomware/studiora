package design

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestSEOPublicURLPreservesSubfolder(t *testing.T) {
	for _, good := range []string{"https://www.example.test", "https://example.test/customer/site/", "http://example.test:8080/site/"} {
		u, ok := SEOBaseURL(good)
		if !ok || !strings.HasSuffix(u, "/") || !strings.HasPrefix(u, strings.TrimRight(good, "/")) {
			t.Errorf("base %q => %q, %t", good, u, ok)
		}
	}
	for _, bad := range []string{"/site", "https:///site", "//example.test", "https://user@example.test", "https://example.test?campaign=x", "https://example.test/#content", "https://example.test/before/../after", "https://example.test/before/%2e%2e/after"} {
		if _, ok := SEOBaseURL(bad); ok {
			t.Errorf("invalid site address %q accepted", bad)
		}
	}
}

func TestSEOShareImagesAreCountedAndValidated(t *testing.T) {
	var d Document
	if err := json.Unmarshal([]byte(`{"site":{"seo":{"shareImage":"assets/cover.png"}},"pages":[{"id":"home","title":"Home","seo":{"shareImage":"assets/cover.png"}},{"id":"about","title":"About","seo":{"shareImage":"https://example.test/image.png"}}]}`), &d); err != nil {
		t.Fatal(err)
	}
	if got := d.AssetUses("cover.png"); got != 2 {
		t.Errorf("share image references = %d, want 2", got)
	}
	p := d.Pages[1]
	d.Pages[1].SEO.Title = strings.Repeat("é", 201)
	v := validator{doc: d}
	v.pageSEO("page:about.seo", p.SEO)
	if len(v.issues) != 2 || v.issues[0].Path != "page:about.seo.title" || v.issues[1].Path != "page:about.seo.shareImage" {
		t.Fatalf("SEO validation issues = %+v", v.issues)
	}
}
