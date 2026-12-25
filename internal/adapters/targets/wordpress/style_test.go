package wordpress

import (
	"encoding/json"
	"strings"
	"testing"

	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestStylesCompileToThemeCSS(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Tokens.Spacing = []design.Size{{Slug: "md", Name: "Medium", Value: "1.5rem"}}
	d.Tokens.Elements = map[string]map[string]string{"h2": {"fontSize@desktop": "3rem"}}
	c := d.Tokens.Colors[1].Slug
	head := design.Node{Type: design.NodeHeading, Props: map[string]string{"text": "Hi", "align": "center", "padding": "md", "padding@mobile": "0.75rem", "background": c, "hidden@tablet": "true"}}
	btn := design.Node{Type: design.NodeButton, Props: map[string]string{"text": "Go", "url": "https://example.com", "style": "outline", "borderRadius": "0"}}
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, head, btn)
	b := compileStarterTheme(t, d)

	var tj struct {
		Settings struct {
			Spacing struct {
				SpacingSizes []map[string]string `json:"spacingSizes"`
			} `json:"spacing"`
		} `json:"settings"`
		Styles struct {
			CSS string `json:"css"`
		} `json:"styles"`
	}
	if err := json.Unmarshal(b.Files["my-site/theme.json"], &tj); err != nil {
		t.Fatal(err)
	}
	if s := tj.Settings.Spacing.SpacingSizes; len(s) != 1 || s[0]["slug"] != "md" || s[0]["size"] != "1.5rem" {
		t.Errorf("spacingSizes = %v", s)
	}
	hc, bc := stylecss.Class(head), stylecss.Class(btn)
	for _, want := range []string{
		":root ." + hc + " { background-color: var(--wp--preset--color--" + c + "); padding: var(--wp--preset--spacing--md); }",
		"@media (width < 600px) {\n  :root ." + hc + " { padding: 0.75rem; }\n}",
		"@media (min-width: 600px) and (max-width: 1023.98px) {\n  :root ." + hc + " { display: none !important; }",
		":root ." + bc + ".wp-block-button .wp-block-button__link { border-radius: 0; }",
		"@media (min-width: 1024px) {\n  :root h2 { font-size: 3rem; }\n}",
	} {
		if !strings.Contains(tj.Styles.CSS, want) {
			t.Errorf("styles.css lacks %q\n%s", want, tj.Styles.CSS)
		}
	}
	part := string(b.Files["my-site/parts/"+d.Parts[0].ID+".html"])
	checkBlocks(t, "part", part)
	for _, want := range []string{
		`"className":"` + hc + `"`, `<h2 class="wp-block-heading has-text-align-center ` + hc + `">Hi</h2>`,
		`"className":"is-style-outline ` + bc + `"`, `<div class="wp-block-button is-style-outline ` + bc + `">`,
	} {
		if !strings.Contains(part, want) {
			t.Errorf("part lacks %q\n%s", want, part)
		}
	}
}

func TestAssetBackgroundsAreReportedOnlyWhenUnshippable(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Tokens.Body = map[string]string{"backgroundImage": "assets/paper.png"}
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{Type: design.NodeGroup,
		Props: map[string]string{"backgroundImage@desktop": "assets/Hero Shot.jpg"}})
	issues := Target{}.Compatibility(ports.Source{Kind: "theme", Design: d})
	var found []string
	for _, is := range issues {
		if strings.Contains(is.Message, "backgroundImage") {
			found = append(found, is.Path)
		}
	}
	if len(found) != 1 || !strings.HasPrefix(found[0], "part:") {
		t.Errorf("asset background issues at %v", found)
	}
	b := compileStarterTheme(t, d)
	if strings.Contains(string(b.Files["my-site/theme.json"]), "assets/") {
		t.Error("theme.json custom CSS is inline in the page and must not point at theme files")
	}
}

// Found by the fidelity gate (Agency): navigation links and outline buttons
// showed ink where the canvas shows the link colour.
func TestLinkColourReachesNavigationAndOutlineButtons(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Tokens.Elements = map[string]map[string]string{
		"link":       {"color": "contrast", "textDecoration": "none"},
		"link:hover": {"color": "base"},
	}
	css := customCSS(d)
	for _, want := range []string{
		":root .wp-block-navigation a.wp-block-navigation-item__content { color: var(--wp--preset--color--contrast); }",
		":root .wp-block-button.is-style-outline > .wp-block-button__link:not(.has-text-color) { color: var(--wp--preset--color--contrast); }",
		":root .wp-block-navigation a.wp-block-navigation-item__content:hover { color: var(--wp--preset--color--base); }",
	} {
		if !strings.Contains(css, want) {
			t.Errorf("missing %q in\n%s", want, css)
		}
	}
	if strings.Contains(css, "wp-block-navigation-item__content { text-decoration") {
		t.Error("only the colour is carried, not other link props")
	}
	// An outline button with its own colour keeps it.
	d.Tokens.Elements["button-outline"] = map[string]string{"color": "base"}
	if strings.Contains(customCSS(d), "is-style-outline > .wp-block-button__link:not(.has-text-color) { color: var(--wp--preset--color--contrast)") {
		t.Error("the link colour must not override the outline button's own colour")
	}
}

// Found by the fidelity gate: WordPress quotes used the body size and lists
// a 40px indent; the canvas uses the large size and 1.5em.
func TestListAndQuoteMatchTheCanvas(t *testing.T) {
	d := loadStarter(t, "simple")
	if css := customCSS(d); strings.Contains(css, "wp-block-quote") || strings.Contains(css, "wp-block-list") {
		t.Error("no list or quote CSS when the design has none")
	}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes,
		design.Node{Type: design.NodeList, Props: map[string]string{"items": "a\nb"}},
		design.Node{Type: design.NodeQuote, Props: map[string]string{"text": "q"}})
	css := customCSS(d)
	for _, want := range []string{
		":root .wp-block-list { margin-inline: 0; margin-block-end: 0; padding-inline-start: 1.5em; }",
		":root .wp-block-quote p { font-size: var(--studiora-quote-font-size, var(--wp--preset--font-size--large, 1.5rem)); }",
	} {
		if !strings.Contains(css, want) {
			t.Errorf("missing %q", want)
		}
	}
}

func TestAlignmentCSSAppliesToThePortableBlockWrappers(t *testing.T) {
	d := loadStarter(t, "simple")
	button := design.Node{Type: design.NodeButton, Props: map[string]string{
		"text": "Learn more", "url": "/about", "alignSelf": "end", "alignSelf@mobile": "auto",
	}}
	image := design.Node{Type: design.NodeImage, Props: map[string]string{
		"src": "https://example.com/photo.png", "alt": "Building", "alignSelf": "end",
	}}
	group := design.Node{Type: design.NodeGroup, Props: map[string]string{
		"layout": "row", "alignItems": "start", "alignItems@mobile": "center",
	}, Children: []design.Node{button, image}}
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, group)
	b := compileStarterTheme(t, d)
	part := string(b.Files["my-site/parts/"+d.Parts[0].ID+".html"])
	checkBlocks(t, "alignment", part)
	css := customCSS(d)
	for _, want := range []string{
		":root ." + stylecss.Class(group) + " { align-items: flex-start; }",
		":root .wp-block-buttons:has(> ." + stylecss.Class(button) + ") { align-self: flex-end; }",
		":root ." + stylecss.Class(image) + " { align-self: flex-end; }",
	} {
		if !strings.Contains(css, want) {
			t.Errorf("missing %s from compiled theme CSS", want)
		}
	}
	for _, want := range []string{"wp-block-group " + stylecss.Class(group), "wp-block-image " + stylecss.Class(image), "wp-block-button " + stylecss.Class(button)} {
		if !strings.Contains(part, want) {
			t.Errorf("missing %s from compiled block markup", want)
		}
	}
}

func TestDirectionalButtonSpacingUsesTheOuterBlockForMargins(t *testing.T) {
	d := loadStarter(t, "simple")
	button := design.Node{Type: design.NodeButton, Props: map[string]string{
		"text": "Learn more", "url": "/about", "paddingX": "12px", "paddingRight": "10px",
		"margin": "0 auto", "marginLeft@mobile": "8px",
	}}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, button)
	css := customCSS(d)
	class := stylecss.Class(button)
	wrapper := ":root .wp-block-buttons:has(> ." + class + ")"
	link := ":root ." + class + ".wp-block-button .wp-block-button__link"
	for _, want := range []string{
		link + " { padding-left: 12px; padding-right: 12px; padding-right: 10px; }",
		wrapper + " { margin: 0 auto; }",
		"@media (width < 600px) {\n  " + wrapper + " { margin-left: 8px; }",
	} {
		if !strings.Contains(css, want) {
			t.Errorf("missing %q in theme CSS", want)
		}
	}
	if strings.Contains(css, link+" { margin") {
		t.Errorf("margin should move the button block, not the styled link")
	}
}

func TestShortPageFooterUsesNativeTemplatePart(t *testing.T) {
	d := loadStarter(t, "simple")
	b := compileStarterTheme(t, d)
	tpl := string(b.Files["my-site/templates/page.html"])
	checkBlocks(t, "page", tpl)
	if !strings.Contains(tpl, `"area":"footer","className":"studiora-footer-region","slug":"footer"`) {
		t.Fatalf("the native footer template part is not marked for page flow:\n%s", tpl)
	}
	if !strings.Contains(customCSS(d), ".wp-site-blocks:has(> :is(main, .wp-block-post-content, .with-sidebar) ~ :is(footer, .studiora-footer-region))") {
		t.Fatal("the exported shell should expand only when content precedes a site footer")
	}
}

func TestContainerWidthPresetsUseNativeBlockAlignment(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{Type: design.NodeGroup, Props: map[string]string{"containerWidth": "full"}, Children: []design.Node{
		{Type: design.NodeGroup, Props: map[string]string{"containerWidth": "content"}},
		{Type: design.NodeColumns, Props: map[string]string{"containerWidth": "wide"}, Children: []design.Node{{Type: design.NodeColumn}}},
	}})
	b := compileStarterTheme(t, d)
	part := string(b.Files["my-site/parts/"+d.Parts[0].ID+".html"])
	checkBlocks(t, "container widths", part)
	for _, want := range []string{`"align":"full"`, `"align":"wide"`, "wp-block-group alignfull", "wp-block-columns alignwide", `"className":"studiora-width-content"`} {
		if !strings.Contains(part, want) {
			t.Errorf("missing %q from native blocks", want)
		}
	}
}

func TestResponsiveContentGuttersLeaveNativeFullWidthBlocksAlone(t *testing.T) {
	doc := loadStarter(t, "simple")
	css := customCSS(doc)
	for _, fragment := range []string{
		".wp-block-post-content) > :where(h1",
		":not(main, .alignfull, .alignwide",
		"padding-right: var(--studiora-gutter-right)",
		"--studiora-gutter-right: 1.5rem",
	} {
		if !strings.Contains(css, fragment) {
			t.Errorf("missing responsive gutter contract: %s", fragment)
		}
	}
}

func TestOptionalOuterRegionsCompileToNativePartsInTemplateOrder(t *testing.T) {
	d := loadStarter(t, "simple")
	for _, region := range []struct {
		area design.PartArea
		text string
	}{
		{design.AreaBeforeHeader, "Today’s opening hours"},
		{design.AreaAfterFooter, "Legal and copyright"},
	} {
		d.Parts = append(d.Parts, design.Part{
			ID: string(region.area), Area: region.area, Name: region.text,
			Nodes: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": region.text}}},
		})
	}
	for i := range d.Templates {
		tpl := &d.Templates[i]
		if tpl.ID == "page" {
			tpl.Nodes = append([]design.Node{{Type: design.NodePart, Props: map[string]string{"ref": "before-header"}}}, tpl.Nodes...)
			tpl.Nodes = append(tpl.Nodes, design.Node{Type: design.NodePart, Props: map[string]string{"ref": "after-footer"}})
		}
	}
	b := compileStarterTheme(t, d)
	tpl := string(b.Files["my-site/templates/page.html"])
	checkBlocks(t, "page", tpl)
	last := -1
	for _, value := range []string{
		`"className":"studiora-before-header","slug":"before-header"`,
		`"area":"header","slug":"header"`, `<!-- wp:post-content`,
		`"className":"studiora-footer-region","slug":"footer"`,
		`"className":"studiora-after-footer","slug":"after-footer"`,
	} {
		i := strings.Index(tpl, value)
		if i <= last {
			t.Fatalf("template region %q missing or not in order:\n%s", value, tpl)
		}
		last = i
	}
	for _, part := range d.Parts[len(d.Parts)-2:] {
		content := string(b.Files["my-site/parts/"+part.ID+".html"])
		checkBlocks(t, part.ID, content)
		if !strings.Contains(content, part.Name) {
			t.Fatalf("missing authored content for %s", part.ID)
		}
	}
	if tpl := string(b.Files["my-site/templates/index.html"]); strings.Contains(tpl, "before-header") || strings.Contains(tpl, "after-footer") {
		t.Fatal("unused outer parts must not render in templates")
	}
}

func TestAuthoredColumnRowsOverruleNativeAlignmentOnlyWhenExplicit(t *testing.T) {
	d := loadStarter(t, "simple")
	authored := design.Node{Type: design.NodeColumns, Props: map[string]string{
		"alignItems": "start", "alignItems@mobile": "end",
	}, Children: []design.Node{
		{Type: design.NodeColumn, Props: map[string]string{"alignSelf": "center", "alignSelf@mobile": "auto"}},
		{Type: design.NodeColumn},
	}}
	group := design.Node{Type: design.NodeGroup, Props: map[string]string{"layout": "row", "alignItems": "start"}}
	defaultRow := design.Node{Type: design.NodeColumns, Props: map[string]string{"gap": "32px"}, Children: []design.Node{{Type: design.NodeColumn}}}
	advanced := design.Node{Type: design.NodeColumns, Props: map[string]string{"alignItems": "start", "advancedCss": "align-items: center; opacity: .9"}}
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, authored, group, defaultRow, advanced)
	css := customCSS(d)
	for _, want := range []string{
		":root ." + stylecss.Class(authored) + " { align-items: flex-start !important; }",
		":root ." + stylecss.Class(authored) + " { align-items: flex-end !important; }",
		":root ." + stylecss.Class(authored.Children[0]) + " { align-self: center; }",
		":root ." + stylecss.Class(advanced) + " { align-items: flex-start !important; align-items: center !important; opacity: .9; }",
	} {
		if !strings.Contains(css, want) {
			t.Errorf("missing scoped rule: %s", want)
		}
	}
	if strings.Contains(css, ":root ."+stylecss.Class(group)+" { display: flex; flex-direction: row; flex-wrap: wrap; align-items: flex-start !important; }") {
		t.Error("ordinary groups should not force their authored alignment")
	}
	if strings.Contains(css, ":root ."+stylecss.Class(defaultRow)+" { align-items:") {
		t.Error("unset rows should keep stock WordPress alignment")
	}
}

func TestFixedDividerColorCompilesWithEditableNativeSeparator(t *testing.T) {
	src := liveSource(t, "site", false)
	n := design.Node{Type: design.NodeSeparator, Props: map[string]string{
		"dividerKind": "line", "dividerStyle": "double", "dividerFixedColor": "#2c3c76", "anchor": "fixed-rule",
	}}
	src.Design.Pages[0].Nodes = append(src.Design.Pages[0].Nodes, n)
	saved := src.Design.ForWrite()
	src.Design = &saved
	bundles, err := (Target{}).Compile(src)
	if err != nil || len(bundles) < 2 {
		t.Fatalf("portable output %v", err)
	}
	content := string(bundles[1].Files[ContentRoot(src.Slug)+"/content.xml"])
	styleClass := stylecss.Class(n)
	if !strings.Contains(content, `<!-- wp:separator {"anchor":"fixed-rule","className":"studiora-divider divider-style-double divider-align-center `+styleClass+`"} -->`) {
		t.Fatal("fixed rule was not a native separator with the authored style class")
	}
	var theme struct {
		Styles struct {
			CSS string `json:"css"`
		} `json:"styles"`
	}
	if err := json.Unmarshal(bundles[0].Files[src.Slug+"/theme.json"], &theme); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(theme.Styles.CSS, `.`+styleClass+` { --divider-fixed-color: #2c3c76; }`) {
		t.Fatal("fixed rule did not receive its scoped literal in theme styles")
	}
}
