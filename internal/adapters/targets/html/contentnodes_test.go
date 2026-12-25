package html

import (
	"strconv"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func contentDoc(t *testing.T) *design.Document {
	t.Helper()
	d := loadStarter(t, "simple")
	cell := func(text string) design.Node {
		return design.Node{Type: design.NodeTableCell, Props: map[string]string{"text": text}}
	}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes,
		design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "Fresh bread & cakes", "rich": "Fresh <strong>bread</strong> &amp; <a href=\"https://example.com\">cakes</a>"}},
		design.Node{Type: design.NodeList, Props: map[string]string{"ordered": "true", "start": "3"}, Children: []design.Node{
			{Type: design.NodeListItem, Props: map[string]string{"text": "Mix", "rich": "<em>Mix</em>"}},
			{Type: design.NodeListItem, Props: map[string]string{"text": "Bake"}},
		}},
		design.Node{Type: design.NodeQuote, Props: map[string]string{"text": "Best bread", "cite": "A customer", "align": "center"}},
		design.Node{Type: design.NodeSeparator, Props: map[string]string{"style": "dots"}},
		design.Node{Type: design.NodeVideo, Props: map[string]string{"src": "assets/oven.mp4", "poster": "assets/oven.jpg", "autoplay": "true", "loop": "true"}},
		design.Node{Type: design.NodeIcon, Props: map[string]string{"name": "leaf", "size": "2rem", "label": "Organic"}},
		design.Node{Type: design.NodeTable, Props: map[string]string{"caption": "Prices", "header": "true"}, Children: []design.Node{
			{Type: design.NodeTableRow, Children: []design.Node{cell("Loaf"), cell("Price")}},
			{Type: design.NodeTableRow, Children: []design.Node{cell("Rye"), {Type: design.NodeTableCell, Props: map[string]string{"text": "€3", "align": "right"}}}},
		}},
	)
	if err := d.Validate(); err != nil {
		t.Fatal(err)
	}
	return d
}

func TestContentNodes(t *testing.T) {
	d := contentDoc(t)
	home := string(compile(t, ports.Source{Design: d}).Files["site/index.html"])
	for _, want := range []string{
		`<p>Fresh <strong>bread</strong> &amp; <a href="https://example.com">cakes</a></p>`,
		`<ol class="list" start="3"><li><em>Mix</em></li><li>Bake</li></ol>`,
		`<blockquote class="quote has-text-align-center"><p>Best bread</p><cite>A customer</cite></blockquote>`,
		`<hr class="separator is-style-dots">`,
		`<video src="assets/oven.mp4" controls poster="assets/oven.jpg" loop autoplay muted playsinline></video>`,
		`<span class="icon" style="font-size:2rem"><svg`, `aria-label="Organic"`,
		`<caption>Prices</caption><thead><tr><th scope="col">Loaf</th><th scope="col">Price</th></tr></thead>`,
		`<tbody><tr><td>Rye</td><td class="has-text-align-right">€3</td></tr></tbody>`,
	} {
		if !strings.Contains(home, want) {
			t.Errorf("home lacks %q", want)
		}
	}
}

func TestContentNodesAreSelectableOnTheCanvas(t *testing.T) {
	d := contentDoc(t)
	home := string(compile(t, ports.Source{Design: d, Preview: true}).Files["site/index.html"])
	n := len(d.Pages[0].Nodes)
	for _, want := range []string{
		// list item, table row and table cell carry their own path.
		`data-studiora="page:home/` + strconv.Itoa(n-6) + `/1"><span data-studiora-list-copy>Bake</span></li>`,
		`data-studiora="page:home/` + strconv.Itoa(n-1) + `/1/1" data-studiora-text="text">€3</td>`,
	} {
		if !strings.Contains(home, want) {
			t.Errorf("preview lacks %q", want)
		}
	}
}

func TestRichTextNeverCopiesRaw(t *testing.T) {
	n := design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "x", "rich": `<b onclick="x">x</b>`}}
	if got := richText(n); got != "x" {
		t.Errorf("invalid rich text must fall back to the plain text, got %q", got)
	}
}

func TestListMarkersSharePreviewAndStaticStyles(t *testing.T) {
	d := contentDoc(t)
	for _, ordered := range []bool{false, true} {
		props := map[string]string{"marker": "arrow"}
		if ordered {
			props["ordered"], props["start"] = "true", "7"
		}
		d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{Type: design.NodeList, Props: props, Children: []design.Node{
			{Type: design.NodeListItem, Props: map[string]string{"text": "One"}},
		}})
	}
	for _, preview := range []bool{true, false} {
		files := compile(t, ports.Source{Design: d, Preview: preview}).Files
		home := string(files["site/index.html"])
		css := string(files["site/"+Stylesheet])
		for _, want := range []string{
			`<ul class="list studiora-marker-arrow"`, `<ol class="list" start="7"`,
		} {
			if !strings.Contains(home, want) {
				t.Errorf("preview=%v: markup lacks %q", preview, want)
			}
		}
		for _, want := range []string{`ul.studiora-marker-arrow > li`, `ul.studiora-marker-arrow:dir(rtl) > li`, `list-style-type: "→  "`, `list-style-type: "←  "`} {
			if !strings.Contains(css, want) {
				t.Errorf("preview=%v: stylesheet lacks %q", preview, want)
			}
		}
	}
}

func TestWaveDividerExport(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{Type: design.NodeSeparator, Props: map[string]string{"style": "wave", "boxHeight": "36px"}})
	if err := d.Validate(); err != nil {
		t.Fatal(err)
	}
	files := compile(t, ports.Source{Design: d}).Files
	if !strings.Contains(string(files["site/index.html"]), `class="separator is-style-wave st-`) {
		t.Fatal("wave is not a styled semantic rule")
	}
	var css string
	for path, b := range files {
		if strings.HasSuffix(path, ".css") {
			css += string(b)
		}
	}
	for _, want := range []string{".separator:where(.is-style-wave)", "clip-path: polygon(", "height: 36px"} {
		if !strings.Contains(css, want) {
			t.Errorf("styles lack %s", want)
		}
	}
}

func TestOptInTableRowHeadersAreScopedInPreviewAndExport(t *testing.T) {
	d := contentDoc(t)
	table := d.Pages[0].Nodes[len(d.Pages[0].Nodes)-1]
	// Copy properties so the ordinary table must remain untouched.
	table.Props = map[string]string{"caption": "Compare plans", "header": "true", "rowHeaders": "true"}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, table)
	if err := d.Validate(); err != nil {
		t.Fatalf("valid comparison table: %v", err)
	}
	for _, preview := range []bool{false, true} {
		home := string(compile(t, ports.Source{Design: d, Preview: preview}).Files["site/index.html"])
		if strings.Count(home, `scope="row"`) != 1 || strings.Count(home, `>Rye</td>`) != 1 || strings.Count(home, `>Rye</th>`) != 1 {
			t.Errorf("preview=%v: only the table that opts in should expose Rye as a row header", preview)
		}
		if strings.Count(home, `scope="col"`) != 4 {
			t.Errorf("preview=%v: both tables must retain their column headers", preview)
		}
	}
}

func TestSectionPricingProjectsOneTableWithNativeBillingChoice(t *testing.T) {
	d := loadStarter(t, "simple")
	payload := `{"caption":"Compare offers","featureLabel":"Feature","billingLabel":"Billing period","monthlyLabel":"Monthly","yearlyLabel":"Yearly","featuredLabel":"Recommended","yesLabel":"Included","noLabel":"Not included","unsetLabel":"Not specified","featuredPlan":"plus","plans":[{"id":"start","name":"Start","monthly":"10 €","yearly":"100 €","includes":[]},{"id":"plus","name":"Plus","includes":["support"]}],"features":[{"id":"support","name":"Support & advice"}]}`
	group := design.Node{Type: design.NodeGroup, Props: map[string]string{"tag": "section", "sectionCategory": "pricing", "sectionFrame": "stack", "pricingData": payload}}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, group, group)
	if err := d.Validate(); err != nil {
		t.Fatal(err)
	}
	for _, preview := range []bool{false, true} {
		f := compile(t, ports.Source{Design: d, Preview: preview}).Files
		html := string(f["site/index.html"])
		for _, want := range []string{`<legend>Billing period</legend>`, `value="monthly" checked`, `value="yearly"`, `<caption>Compare offers</caption>`, `Plus (Recommended)`, `scope="row">Support &amp; advice</th><td>Not included</td><td>Included</td>`, `class="pricing-monthly"`, `class="pricing-yearly"`} {
			if strings.Count(html, want) != 2 {
				t.Errorf("preview=%v: expected two independent sections with %q", preview, want)
			}
		}
		if strings.Count(html, `name="studiora-pricing-period"`) != 2 || strings.Count(html, `name="studiora-pricing-period-2"`) != 2 {
			t.Error("billing radios are not isolated per comparison")
		}
		if !strings.Contains(string(f["site/"+Stylesheet]), "@supports selector(:has(*))") {
			t.Error("no capability guard for optional billing switch")
		}
	}
	group.Props["pricingData"] = strings.Replace(payload, `"featuredPlan"`, `"sample":true,"featuredPlan"`, 1)
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, group)
	if issues := d.UnfinishedContent(); len(issues) == 0 || issues[len(issues)-1].Code != "pricing-sample-copy" {
		t.Error("sample comparison was not identified as unfinished")
	}
}
