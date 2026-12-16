package html

import (
	"encoding/json"
	"fmt"

	"studiora/internal/domain/design"
)

type faqGroup struct {
	name string
	open bool
}

type faqEntity struct {
	Type   string    `json:"@type"`
	Name   string    `json:"name"`
	Answer faqAnswer `json:"acceptedAnswer"`
}

type faqAnswer struct {
	Type string `json:"@type"`
	Text string `json:"text"`
}

type faqRender struct {
	next  int
	nodes map[string]*faqGroup
	pairs []faqEntity
}

func (f *faqRender) register(path string, n design.Node) {
	mode := n.FAQMode()
	if mode == "" {
		return
	}
	if f.nodes == nil {
		f.nodes = make(map[string]*faqGroup)
	}
	g := &faqGroup{}
	if mode == "single" {
		f.next++
		g.name = fmt.Sprintf("studiora-faq-%d", f.next)
	}
	for i, child := range n.Children {
		at := fmt.Sprintf("%s/%d", path, i)
		if child.Type == design.NodeDetails {
			f.nodes[at] = g
		}
		if child.SectionSlot() == "body" {
			for j, disclosure := range child.Children {
				if disclosure.Type == design.NodeDetails {
					f.nodes[fmt.Sprintf("%s/%d", at, j)] = g
				}
			}
		}
	}
}

func (f *faqRender) details(g *faqGroup, n design.Node) string {
	open := n.Prop("open") == "true"
	state := ""
	if g != nil {
		if g.name != "" {
			state = ` name="` + g.name + `"`
			if g.open {
				open = false
			}
			g.open = g.open || open
		}
		if q, a, ok := n.FAQAnswer(); ok {
			f.pairs = append(f.pairs, faqEntity{"Question", q, faqAnswer{"Answer", a}})
		}
	}
	if open {
		state += " open"
	}
	return state
}

func (r *renderer) faqHead(p design.Page) {
	if r.src.Preview || p.Status != design.PagePublished || (p.SEO != nil && p.SEO.NoIndex) || len(r.faq.pairs) == 0 {
		return
	}
	// encoding/json escapes markup delimiters even inside user-authored text.
	data, err := json.Marshal(struct {
		Context string      `json:"@context"`
		Type    string      `json:"@type"`
		Pairs   []faqEntity `json:"mainEntity"`
	}{"https://schema.org", "FAQPage", r.faq.pairs})
	if err == nil {
		r.w("<script type=\"application/ld+json\">%s</script>\n", data)
	}
}
