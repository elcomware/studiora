package design

import (
	"fmt"
	"slices"
	"testing"
)

func TestUnfinishedMediaDoesNotPreventSavingDesign(t *testing.T) {
	d := load(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes,
		Node{Type: NodeImage},
		Node{Type: NodeVideo, Props: map[string]string{"src": "https://"}},
		Node{Type: NodeEmbed, Props: map[string]string{"provider": "youtube", "title": "Our talk"}},
		Node{Type: NodeSocialLinks, Children: []Node{{Type: NodeSocialLink, Props: map[string]string{"service": "link"}}}},
	)
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, Node{Type: NodeSiteLogo, Props: map[string]string{"src": "http://"}})
	if issue := d.Validate(); issue != nil {
		t.Fatalf("the unfinished media blocked the whole design: %v", issue)
	}
	d.Pages = append(d.Pages, Page{ID: "held", Slug: "held", Title: "Draft", Status: PageDraft,
		Nodes: []Node{{Type: NodeImage}}})
	issues := d.UnfinishedMedia()
	for _, want := range []struct {
		path, code string
		blocking   bool
	}{
		{fmt.Sprintf("part:%s/%d", d.Parts[0].ID, len(d.Parts[0].Nodes)-1), "missing-picture", true},
		{"page:home/1", "missing-picture", true},
		{"page:home/2", "missing-video", true},
		{"page:home/3", "missing-video-link", true},
		{"page:home/4/0", "missing-social-link", true},
		{"page:held/0", "missing-picture", false},
	} {
		if !slices.ContainsFunc(issues, func(i Issue) bool {
			return i.Path == want.path && i.Code == want.code && i.Blocking == want.blocking && i.Message != ""
		}) {
			t.Errorf("missing precise unfinished report %#v: %v", want, issues)
		}
	}
}

func TestHTTPURLsMustHaveAnActualHost(t *testing.T) {
	for _, value := range []string{"http://", "https://", "https:///watch", "https://:443/watch"} {
		if SafeURL(value) {
			t.Errorf("accepted incomplete network URL %q", value)
		}
	}
	for _, value := range []string{"https://example.test/picture.png", "http://localhost:8080", "https://[::1]/", "/picture.png", "#top"} {
		if !SafeURL(value) {
			t.Errorf("rejected complete or relative URL %q", value)
		}
	}
}

func TestMalformedMediaURLIsNotAnUnfinishedPlaceholder(t *testing.T) {
	d := load(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeImage, Props: map[string]string{"src": "https:///photo.png"}})
	if issue := d.Validate(); issue == nil {
		t.Fatal("accepted a malformed media address rather than an empty or legacy placeholder")
	}
}
