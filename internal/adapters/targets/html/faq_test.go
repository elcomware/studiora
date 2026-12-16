package html

import (
	"encoding/json"
	"regexp"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestPublishedFAQHasIsolatedDisclosureNamesAndVisibleStructuredAnswers(t *testing.T) {
	d := loadStarter(t, "simple")
	details := func(q, a string, sample bool) design.Node {
		props := map[string]string{"summary": q, "open": "true"}
		if sample {
			props["sectionSample"] = "true"
		}
		return design.Node{Type: design.NodeDetails, Props: props,
			Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": a}}}}
	}
	makeFAQ := func(mode, label string) design.Node {
		n := []design.Node{details(label+" question one", "An answer with & and < characters.", false),
			details(label+" question two", "Another legible answer.", false),
			details(label+" unreviewed sample", "This sample must not publish.", true)}
		return design.Node{Type: design.NodeGroup, Props: map[string]string{
			"tag": "section", "sectionCategory": "faq", "sectionFrame": "stack", "faqMode": mode,
		}, Children: []design.Node{{Type: design.NodeGroup, Props: map[string]string{"sectionSlot": "body"}, Children: n}}}
	}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, makeFAQ("single", "First"), makeFAQ("multiple", "Second"),
		makeFAQ("single", "Third"), details("An unrelated disclosure", "Never a FAQ answer.", false))
	out := compile(t, ports.Source{Design: d})
	index := string(out.Files[out.Root+"/index.html"])
	names := regexp.MustCompile(`<details[^>]*\sname="([^"]+)"`).FindAllStringSubmatch(index, -1)
	if len(names) != 4 || names[0][1] != names[1][1] || names[2][1] != names[3][1] || names[0][1] == names[2][1] {
		t.Fatalf("wrong isolated disclosure groups: %v", names)
	}
	for _, item := range []struct {
		label string
		open  bool
	}{{"First question one", true}, {"First question two", false}, {"Second question one", true}, {"Second question two", true}, {"Third question one", true}, {"Third question two", false}} {
		match := regexp.MustCompile(`<details([^>]*)><summary>` + regexp.QuoteMeta(item.label) + `</summary>`).FindStringSubmatch(index)
		if len(match) == 0 || regexp.MustCompile(`\sopen(?:\s|$)`).MatchString(match[1]) != item.open {
			t.Fatalf("unexpected initial disclosure state for %s: %v", item.label, match)
		}
	}
	scripts := regexp.MustCompile(`(?s)<script[^>]*type="application/ld\+json"[^>]*>(.*?)</script>`).FindAllStringSubmatch(index, -1)
	seen := 0
	for _, script := range scripts {
		var data struct {
			Type  string `json:"@type"`
			Pairs []struct {
				Name   string `json:"name"`
				Answer struct {
					Text string `json:"text"`
				} `json:"acceptedAnswer"`
			} `json:"mainEntity"`
		}
		if err := json.Unmarshal([]byte(script[1]), &data); err != nil {
			t.Fatal(err)
		}
		if data.Type != "FAQPage" {
			continue
		}
		seen++
		if len(data.Pairs) != 6 || data.Pairs[0].Name != "First question one" ||
			data.Pairs[0].Answer.Text != "An answer with & and < characters." {
			t.Fatalf("structured data does not match the visible authored answers: %+v", data)
		}
		for _, p := range data.Pairs {
			if strings.Contains(p.Name, "unreviewed sample") || p.Name == "An unrelated disclosure" {
				t.Fatalf("structured data included copy outside the published FAQ: %+v", p)
			}
		}
	}
	if seen != 1 {
		t.Fatalf("expected exactly one FAQPage document; found %d", seen)
	}
	preview := compile(t, ports.Source{Design: d, Preview: true})
	canvas := string(preview.Files[preview.Root+"/index.html"])
	if !strings.Contains(canvas, "First question one") {
		t.Fatal("the test did not locate the actual canvas document")
	}
	if strings.Contains(canvas, "application/ld+json") {
		t.Fatal("the read-only canvas must not gain a structured-data script")
	}
}
