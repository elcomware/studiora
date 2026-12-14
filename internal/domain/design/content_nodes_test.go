package design

import (
	"strings"
	"testing"
)

// s3 returns the simple starter with every S3 feature on the About page.
func s3(t *testing.T) Document {
	d := load(t, "simple")
	txt := func(text, rich string) map[string]string {
		p := map[string]string{"text": text}
		if rich != "" {
			p["rich"] = rich
		}
		return p
	}
	nodes := []Node{
		{Type: NodeParagraph, Props: txt("Fresh bread & cakes, daily.", "<strong>Fresh</strong> bread &amp; cakes,<br>daily.")},
		{Type: NodeList, Props: map[string]string{"ordered": "true", "start": "3"}, Children: []Node{
			{Type: NodeListItem, Props: txt("Sourdough", "")},
			{Type: NodeListItem, Props: txt("Rye on Sundays", `Rye on <a href="/sundays/">Sundays</a>`)},
		}},
		{Type: NodeQuote, Props: map[string]string{"text": "Best loaf in town.", "cite": "A neighbour", "align": "center"}},
		{Type: NodeSeparator, Props: map[string]string{"style": "dots"}},
		{Type: NodeVideo, Props: map[string]string{"src": "assets/oven.mp4", "poster": "assets/oven.jpg", "loop": "true", "autoplay": "true"}},
		{Type: NodeVideo, Props: map[string]string{"src": "https://cdn.example.com/a.webm?v=2"}},
		{Type: NodeIcon, Props: map[string]string{"name": "clock", "size": "2rem", "label": "Opening hours"}},
		{Type: NodeTable, Props: map[string]string{"caption": "Opening hours", "header": "true"}, Children: []Node{
			{Type: NodeTableRow, Children: []Node{{Type: NodeTableCell, Props: txt("Day", "")}, {Type: NodeTableCell, Props: map[string]string{"text": "Hours", "align": "right"}}}},
			{Type: NodeTableRow, Children: []Node{{Type: NodeTableCell, Props: txt("Monday", "<em>Monday</em>")}, {Type: NodeTableCell}}},
		}},
	}
	for i := range d.Pages {
		if d.Pages[i].ID == "about" {
			d.Pages[i].Nodes = append(d.Pages[i].Nodes, nodes...)
		}
	}
	return d
}

func TestS3DocumentIsValid(t *testing.T) {
	if got := issues(t, s3(t)); len(got) != 0 {
		t.Fatalf("valid S3 document refused: %v", got)
	}
}

func TestS3Refusals(t *testing.T) {
	about := func(d *Document) *[]Node {
		for i := range d.Pages {
			if d.Pages[i].ID == "about" {
				return &d.Pages[i].Nodes
			}
		}
		t.Fatal("no about page")
		return nil
	}
	find := func(d *Document, typ NodeType) *Node {
		var walk func([]Node) *Node
		walk = func(ns []Node) *Node {
			for i := range ns {
				if ns[i].Type == typ {
					return &ns[i]
				}
				if n := walk(ns[i].Children); n != nil {
					return n
				}
			}
			return nil
		}
		n := walk(*about(d))
		if n == nil {
			t.Fatalf("no %s", typ)
		}
		return n
	}
	add := func(n Node) func(d *Document) {
		return func(d *Document) { *about(d) = append(*about(d), n) }
	}
	for _, c := range []struct {
		name string
		edit func(d *Document)
		want string
	}{
		{"rich with a script", func(d *Document) { p := find(d, NodeParagraph); p.Props["rich"] = "<script>x</script>" }, "<script> is not allowed"},
		{"rich and text disagree", func(d *Document) { find(d, NodeListItem).Props["rich"] = "<em>Rye</em>" }, "text must hold the plain words of rich"},
		{"rich on a button", func(d *Document) {
			add(Node{Type: NodeButton, Props: map[string]string{"text": "Go", "url": "#", "rich": "<em>Go</em>"}})(d)
		}, `has no property "rich"`},
		{"paragraph in a list", func(d *Document) {
			l := find(d, NodeList)
			l.Children = append(l.Children, Node{Type: NodeParagraph, Props: map[string]string{"text": "x"}})
		}, "list may only contain list-item nodes"},
		{"list item outside a list", add(Node{Type: NodeListItem, Props: map[string]string{"text": "x"}}), "list-item must be inside list"},
		{"bad start", func(d *Document) { find(d, NodeList).Props["start"] = "0" }, "start must be a whole number"},
		{"quote without text", func(d *Document) { delete(find(d, NodeQuote).Props, "text") }, `quote needs "text"`},
		{"bad separator style", func(d *Document) { find(d, NodeSeparator).Props["style"] = "zigzag" }, `"zigzag" is not a valid style`},
		{"video page link", func(d *Document) { find(d, NodeVideo).Props["src"] = "https://youtube.com/watch?v=x" }, "must be an .mp4, .webm or .ogv file"},
		{"unsafe poster", func(d *Document) { find(d, NodeVideo).Props["poster"] = "javascript:x" }, "video poster must be a safe URL"},
		{"unknown icon", func(d *Document) { find(d, NodeIcon).Props["name"] = "unicorn" }, `unknown icon "unicorn"`},
		{"icon size not a length", func(d *Document) { find(d, NodeIcon).Props["size"] = "big" }, "size must be a CSS length"},
		{"cell outside a row", func(d *Document) {
			find(d, NodeTable).Children = append(find(d, NodeTable).Children, Node{Type: NodeTableCell})
		}, "table may only contain table-row nodes"},
		{"row outside a table", add(Node{Type: NodeTableRow}), "table-row must be inside table"},
		{"column outside columns", add(Node{Type: NodeColumn}), "column must be inside columns"},
	} {
		t.Run(c.name, func(t *testing.T) {
			d := s3(t)
			c.edit(&d)
			got := strings.Join(issues(t, d), "\n")
			if !strings.Contains(got, c.want) {
				t.Fatalf("want an issue containing %q, got:\n%s", c.want, got)
			}
		})
	}
}

func TestIconSVG(t *testing.T) {
	for _, name := range IconNames() {
		svg := IconSVG(name, "")
		if !strings.HasPrefix(svg, "<svg ") || !strings.Contains(svg, `aria-hidden="true"`) || !strings.HasSuffix(svg, "</svg>") {
			t.Errorf("%s: %s", name, svg)
		}
	}
	if got := IconSVG("clock", `Open "late" & <early>`); !strings.Contains(got, `role="img" aria-label="Open &quot;late&quot; &amp; &lt;early&gt;"`) {
		t.Errorf("label not escaped: %s", got)
	}
	if IconSVG("unicorn", "") != "" {
		t.Error("unknown icon drew something")
	}
}

func TestListMarkerVocabulary(t *testing.T) {
	for _, tc := range []struct {
		nodeType NodeType
		marker   string
		valid    bool
	}{
		{NodeList, "circle", true},
		{NodeList, "arrow", true},
		{NodeList, "check", true},
		{NodeList, "none; color: red", false},
		{NodeParagraph, "circle", false},
	} {
		d := load(t, "simple")
		node := Node{Type: tc.nodeType, Props: map[string]string{"marker": tc.marker}}
		if tc.nodeType == NodeList {
			node.Children = []Node{{Type: NodeListItem, Props: map[string]string{"text": "One"}}}
		}
		d.Pages[0].Nodes = append(d.Pages[0].Nodes, node)
		if found := issues(t, d); (len(found) == 0) != tc.valid {
			t.Errorf("%s with %q (valid=%v) unexpected issues: %v", tc.nodeType, tc.marker, tc.valid, found)
		}
	}
}
