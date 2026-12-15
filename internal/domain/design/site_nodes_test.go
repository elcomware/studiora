package design

import (
	"strings"
	"testing"
)

// s2 returns the simple starter with every S2 feature in use: a sticky
// header with logo, tagline and social links, menu behaviour, and a
// copyright line in the footer.
func s2(t *testing.T) Document {
	d := load(t, "simple")
	d.Meta.Description = "Fresh bread every morning"
	for i := range d.Parts {
		p := &d.Parts[i]
		switch p.Area {
		case AreaHeader:
			p.Sticky = true
			p.Nodes = append(p.Nodes,
				Node{Type: NodeSiteLogo, Props: map[string]string{"src": "assets/logo.svg", "alt": "Acme", "width": "120px"}},
				Node{Type: NodeSiteTagline, Props: map[string]string{"align": "center"}},
				Node{Type: NodeSocialLinks, Props: map[string]string{"justify": "end", "size": "small"}, Children: []Node{
					{Type: NodeSocialLink, Props: map[string]string{"service": "instagram", "url": "https://instagram.com/acme"}},
					{Type: NodeSocialLink, Props: map[string]string{"service": "mail", "url": "mailto:hi@acme.test", "label": "Email us"}},
				}},
				Node{Type: NodeMenu, Props: map[string]string{"menu": "main", "orientation": "vertical", "overlay": "always", "submenu": "click"}},
			)
		case AreaFooter:
			p.Nodes = append(p.Nodes, Node{Type: NodeCopyright, Props: map[string]string{"holder": "Acme Co", "from": "2019"}})
		}
	}
	return d
}

func TestS2DocumentIsValid(t *testing.T) {
	if got := issues(t, s2(t)); len(got) != 0 {
		t.Fatalf("valid S2 document refused: %v", got)
	}
	// Every S2 prop is optional except those the vocabulary requires.
	d := load(t, "simple")
	d.Parts[1].Nodes = append(d.Parts[1].Nodes, Node{Type: NodeCopyright})
	if got := issues(t, d); len(got) != 0 {
		t.Fatalf("bare copyright refused: %v", got)
	}
}

func TestS2Refusals(t *testing.T) {
	header := func(d *Document) *Part {
		for i := range d.Parts {
			if d.Parts[i].Area == AreaHeader {
				return &d.Parts[i]
			}
		}
		t.Fatal("no header")
		return nil
	}
	last := func(p *Part) *Node { return &p.Nodes[len(p.Nodes)-1] }
	social := func(d *Document) *Node {
		for i, n := range header(d).Nodes {
			if n.Type == NodeSocialLinks {
				return &header(d).Nodes[i]
			}
		}
		t.Fatal("no social links")
		return nil
	}
	for _, c := range []struct {
		name string
		edit func(d *Document)
		want string
	}{
		{"sticky footer", func(d *Document) {
			for i := range d.Parts {
				if d.Parts[i].Area == AreaFooter {
					d.Parts[i].Sticky = true
				}
			}
		}, "only a header part can be sticky"},
		{"logo with hostless address", func(d *Document) { header(d).Nodes[1].Props["src"] = "https:///logo.png" }, "logo src must be a safe URL"},
		{"unsafe logo", func(d *Document) { header(d).Nodes[1].Props["src"] = "javascript:alert(1)" }, "logo src must be a safe URL"},
		{"tagline without description", func(d *Document) { d.Meta.Description = " " }, "the site has no tagline"},
		{"unknown service", func(d *Document) { social(d).Children[0].Props["service"] = "myspace" }, `"myspace" is not a valid service`},
		{"social link with hostless address", func(d *Document) { social(d).Children[0].Props["url"] = "https:///profile" }, "unsafe URL"},
		{"mail without mailto", func(d *Document) { social(d).Children[1].Props["url"] = "https://acme.test" }, `takes a "mailto:" address`},
		{"mailto on another service", func(d *Document) { social(d).Children[0].Props["url"] = "mailto:a@b.c" }, `takes a "mailto:" address`},
		{"paragraph in social links", func(d *Document) {
			s := social(d)
			s.Children = append(s.Children, Node{Type: NodeParagraph, Props: map[string]string{"text": "x"}})
		}, "social-links may only contain social-link nodes"},
		{"social link outside social links", func(d *Document) {
			d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeSocialLink, Props: map[string]string{"service": "x", "url": "https://x.com/a"}})
		}, "social-link must be inside social-links"},
		{"bad social size", func(d *Document) { social(d).Props["size"] = "huge" }, `"huge" is not a valid size`},
		{"bad orientation", func(d *Document) { last(header(d)).Props["orientation"] = "diagonal" }, `"diagonal" is not a valid orientation`},
		{"bad overlay", func(d *Document) { last(header(d)).Props["overlay"] = "sometimes" }, `"sometimes" is not a valid overlay`},
		{"bad submenu", func(d *Document) { last(header(d)).Props["submenu"] = "slide" }, `"slide" is not a valid submenu`},
		{"bad copyright year", func(d *Document) {
			for i := range d.Parts {
				if d.Parts[i].Area == AreaFooter {
					last(&d.Parts[i]).Props["from"] = "19"
				}
			}
		}, "from must be a year"},
	} {
		t.Run(c.name, func(t *testing.T) {
			d := s2(t)
			c.edit(&d)
			got := strings.Join(issues(t, d), "\n")
			if !strings.Contains(got, c.want) {
				t.Fatalf("want an issue containing %q, got:\n%s", c.want, got)
			}
		})
	}
}

func TestSocialServicesIncludeAGenericLink(t *testing.T) {
	spec := Vocabulary[NodeSocialLink]
	if !strings.Contains(strings.Join(spec.Allowed["service"], " "), "link") {
		t.Fatal(`"link" must stay a service: it covers any other site`)
	}
}
