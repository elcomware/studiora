package targetcoverage

import (
	"encoding/json"
	"encoding/xml"
	"html"
	"maps"
	"net/url"
	"path"
	"regexp"
	"slices"
	"strings"
	"testing"

	"studiora/internal/adapters/targets/cardfilter"
	"studiora/internal/adapters/targets/wordpress"
	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

const (
	vocabularyTitle   = "Vocabulary page title"
	vocabularyBody    = "Vocabulary page body"
	vocabularyHeader  = "Vocabulary header content"
	vocabularyTagline = "Vocabulary site tagline"
	vocabularyWidget  = "Vocabulary widget content"
	vocabularyClip    = "https://example.com/vocabulary-clip.webm"
)

type vocabularySample struct {
	node      design.Node
	htmlParts []string
	wpParts   []string
}

func vocabularySamples() map[design.NodeType]vocabularySample {
	paragraph := func(text string) design.Node {
		return design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": text}}
	}
	column := design.Node{Type: design.NodeColumn, Props: map[string]string{"width": "37%"},
		Children: []design.Node{paragraph("Vocabulary column content")}}
	social := design.Node{Type: design.NodeSocialLink,
		Props: map[string]string{"service": "link", "url": "https://example.com/vocabulary-profile", "label": "Vocabulary profile"}}
	item := design.Node{Type: design.NodeListItem, Props: map[string]string{"text": "Vocabulary list item"}}
	pair := design.Node{Type: design.NodeDescriptionItem, Props: map[string]string{"text": "Example term"}, Children: []design.Node{paragraph("Example definition")}}
	cell := design.Node{Type: design.NodeTableCell, Props: map[string]string{"text": "Vocabulary table cell"}}
	row := design.Node{Type: design.NodeTableRow, Children: []design.Node{cell}}
	slide := design.Node{Type: design.NodeSlide, Children: []design.Node{paragraph("Vocabulary slide content")}}
	option := design.Node{Type: design.NodeChoiceOption, Props: map[string]string{"text": "Vocabulary option", "value": "25", "chosen": "true"}}
	question := design.Node{Type: design.NodeFormField, Props: map[string]string{"text": "Vocabulary form question", "fieldType": "email", "fieldRequired": "true"}}
	tab := design.Node{Type: design.NodeTab, Props: map[string]string{"text": "Vocabulary tab"}, Children: []design.Node{paragraph("Vocabulary tab content")}}
	return map[design.NodeType]vocabularySample{
		design.NodeGroup: {
			design.Node{Type: design.NodeGroup, Props: map[string]string{"tag": "section"}, Children: []design.Node{paragraph("Vocabulary group content")}},
			[]string{`<section class="group"`, "Vocabulary group content"},
			[]string{"<!-- wp:group ", `"tagName":"section"`, `<section class="wp-block-group"`, "Vocabulary group content"},
		},
		design.NodeColumns: {
			design.Node{Type: design.NodeColumns, Children: []design.Node{column}},
			[]string{`class="columns"`, "Vocabulary column content"},
			[]string{"<!-- wp:columns ", `class="wp-block-columns"`, "Vocabulary column content"},
		},
		design.NodeColumn: {
			column,
			[]string{`class="column"`, "--basis:37%", "Vocabulary column content"},
			[]string{"<!-- wp:column ", "flex-basis:37%", "Vocabulary column content"},
		},
		design.NodeContactForm: {
			design.Node{Type: design.NodeContactForm},
			[]string{`class="studiora-contact"`, "This form cannot send messages on this site."},
			[]string{`<!-- wp:html -->`, "Preview only. Contact delivery can be set up in WordPress."},
		},
		design.NodeSpacer: {
			design.Node{Type: design.NodeSpacer, Props: map[string]string{"height": "53px"}},
			[]string{`class="spacer"`, "height:53px"},
			[]string{"<!-- wp:spacer ", `class="wp-block-spacer"`, "height:53px"},
		},
		design.NodeHeading: {
			design.Node{Type: design.NodeHeading, Props: map[string]string{"text": "Vocabulary heading", "level": "3"}},
			[]string{"<h3>Vocabulary heading</h3>"},
			[]string{"<!-- wp:heading ", `"level":3`, "<h3", "Vocabulary heading</h3>"},
		},
		design.NodeParagraph: {
			paragraph("Vocabulary paragraph"),
			[]string{"<p>Vocabulary paragraph</p>"},
			[]string{"<!-- wp:paragraph ", "<p>Vocabulary paragraph</p>"},
		},
		design.NodeButton: {
			design.Node{Type: design.NodeButton, Props: map[string]string{"text": "Vocabulary action", "url": "https://example.com/vocabulary-action"}},
			[]string{`class="button is-fill"`, `href="https://example.com/vocabulary-action"`, "Vocabulary action</a>"},
			[]string{"<!-- wp:button ", `href="https://example.com/vocabulary-action"`, "Vocabulary action</a>"},
		},
		design.NodeType("details"): {
			design.Node{Type: "details", Props: map[string]string{"summary": "Vocabulary <disclosure>", "open": "true"}, Children: []design.Node{paragraph("Vocabulary nested answer")}},
			[]string{`<details class="studiora-details" open>`, `<summary>Vocabulary &lt;disclosure&gt;</summary>`, "Vocabulary nested answer"},
			[]string{"<!-- wp:details ", `"showContent":true`, `<details class="wp-block-details" open>`, `<summary>Vocabulary &lt;disclosure&gt;</summary>`, "Vocabulary nested answer"},
		},
		design.NodeImage: {
			design.Node{Type: design.NodeImage, Props: map[string]string{"src": "https://example.com/vocabulary-image.png", "alt": "Vocabulary image"}},
			[]string{`<img src="https://example.com/vocabulary-image.png" alt="Vocabulary image"`},
			[]string{"<!-- wp:image ", `<img src="https://example.com/vocabulary-image.png" alt="Vocabulary image"`},
		},
		design.NodeSiteTitle: {
			design.Node{Type: design.NodeSiteTitle, Props: map[string]string{"level": "3"}},
			[]string{`<h3 class="site-title"`, ">Basic site</a></h3>"},
			[]string{"<!-- wp:site-title ", `"level":3`},
		},
		design.NodeMenu: {
			design.Node{Type: design.NodeMenu, Props: map[string]string{"menu": "vocabulary-menu"}},
			[]string{"<nav", "Vocabulary menu item</a>"},
			[]string{"<!-- wp:navigation ", "<!-- wp:navigation-link ", `"label":"Vocabulary menu item"`},
		},
		design.NodeSiteLogo: {
			design.Node{Type: design.NodeSiteLogo, Props: map[string]string{"src": "https://example.com/vocabulary-logo.svg", "alt": "Vocabulary logo"}},
			[]string{`class="site-logo"`, `<img src="https://example.com/vocabulary-logo.svg" alt="Vocabulary logo"`},
			[]string{"<!-- wp:image ", `class="wp-block-image site-logo"`, `<img src="https://example.com/vocabulary-logo.svg" alt="Vocabulary logo"`},
		},
		design.NodeSiteTagline: {
			design.Node{Type: design.NodeSiteTagline},
			[]string{`<p class="site-tagline">` + vocabularyTagline + "</p>"},
			[]string{"<!-- wp:paragraph ", `<p class="site-tagline">` + vocabularyTagline + "</p>"},
		},
		design.NodeSocialLinks: {
			design.Node{Type: design.NodeSocialLinks, Children: []design.Node{social}},
			[]string{`<ul class="social-links `, "Vocabulary profile</span>"},
			[]string{"<!-- wp:social-links ", "<!-- wp:social-link ", `"label":"Vocabulary profile"`},
		},
		design.NodeSocialLink: {
			social,
			[]string{`<a class="social-link is-link" href="https://example.com/vocabulary-profile"`, "Vocabulary profile</span>"},
			[]string{"<!-- wp:social-link ", `"url":"https://example.com/vocabulary-profile"`, `"label":"Vocabulary profile"`},
		},
		design.NodeCopyright: {
			design.Node{Type: design.NodeCopyright, Props: map[string]string{"holder": "Vocabulary holder"}},
			[]string{`<p class="copyright">© 2031 Vocabulary holder</p>`},
			[]string{"<!-- wp:paragraph ", `<p class="copyright">© 2031 Vocabulary holder</p>`},
		},
		design.NodePublishedPageList: {
			design.Node{Type: design.NodePublishedPageList, Props: map[string]string{"pageListLimit": "4", "pageListEmpty": "No published pages yet"}},
			[]string{`<p class="published-page-list-empty">No published pages yet</p>`},
			nil,
		},
		design.NodeDownloadList: {
			design.Node{Type: design.NodeDownloadList, Props: map[string]string{"downloadSelection": `["vocabulary-map.png"]`}},
			[]string{`<ul class="studiora-download-list"`, `href="downloads/vocabulary-map.png" download`, "PNG"},
			[]string{`<!-- wp:list {"className":"studiora-download-list"} -->`, "<!-- wp:list-item -->", `download="vocabulary-map.png"`, "PNG"},
		},
		design.NodeList: {
			design.Node{Type: design.NodeList, Props: map[string]string{"ordered": "true", "start": "7"}, Children: []design.Node{item}},
			[]string{`<ol class="list" start="7"`, "Vocabulary list item</li>"},
			[]string{"<!-- wp:list ", `<ol start="7" class="wp-block-list"`, "Vocabulary list item</li>"},
		},
		design.NodeListItem: {
			item,
			[]string{"<li>Vocabulary list item</li>"},
			[]string{"<!-- wp:list-item ", "<li>Vocabulary list item</li>"},
		},
		design.NodeDescriptionList: {
			design.Node{Type: design.NodeDescriptionList, Props: map[string]string{"descriptionLayout": "columns"}, Children: []design.Node{pair}},
			[]string{"<dl", "<dt>Example term</dt>", "Example definition"},
			[]string{"<!-- wp:group ", "studiora-definition-row", "<strong>Example term</strong>", "Example definition"},
		},
		design.NodeDescriptionItem: {
			pair,
			[]string{"<dt>Example term</dt>", "Example definition"},
			[]string{"<!-- wp:group ", "studiora-definition-row", "<strong>Example term</strong>", "Example definition"},
		},
		design.NodeQuote: {
			design.Node{Type: design.NodeQuote, Props: map[string]string{"text": "Vocabulary quotation", "cite": "Vocabulary citation"}},
			[]string{`<blockquote class="quote"`, "Vocabulary quotation</p>", "<cite>Vocabulary citation</cite>"},
			[]string{"<!-- wp:quote ", `<blockquote class="wp-block-quote"`, "Vocabulary quotation</p>", "<cite>Vocabulary citation</cite>"},
		},
		design.NodeSeparator: {
			design.Node{Type: design.NodeSeparator, Props: map[string]string{"style": "wide"}},
			[]string{`<hr class="separator is-style-wide"`},
			[]string{"<!-- wp:separator ", `<hr class="wp-block-separator has-alpha-channel-opacity is-style-wide"`},
		},
		design.NodeVideo: {
			design.Node{Type: design.NodeVideo, Props: map[string]string{"src": vocabularyClip}},
			[]string{"<video ", `src="` + vocabularyClip + `"`, " controls"},
			[]string{"<!-- wp:video ", "<video ", `src="` + vocabularyClip + `"`, " controls"},
		},
		design.NodeIcon: {
			design.Node{Type: design.NodeIcon, Props: map[string]string{"name": "leaf", "label": "Vocabulary icon"}},
			[]string{`<span class="icon"`, "<svg ", `aria-label="Vocabulary icon"`},
			[]string{"<!-- wp:html ", `<span class="studiora-icon"`, "<svg ", `aria-label="Vocabulary icon"`},
		},
		design.NodeTable: {
			design.Node{Type: design.NodeTable, Props: map[string]string{"caption": "Vocabulary table caption", "header": "true"}, Children: []design.Node{row}},
			[]string{"<table>", "<caption>Vocabulary table caption</caption>", "Vocabulary table cell</th>"},
			[]string{"<!-- wp:table ", "<table>", ">Vocabulary table caption</figcaption>", "Vocabulary table cell</th>"},
		},
		design.NodeTableRow: {
			row,
			[]string{"<tr><td>Vocabulary table cell</td></tr>"},
			[]string{"<!-- wp:table ", "<tr><td>Vocabulary table cell</td></tr>"},
		},
		design.NodeTableCell: {
			cell,
			[]string{"<td>Vocabulary table cell</td>"},
			[]string{"<!-- wp:table ", "<td>Vocabulary table cell</td>"},
		},
		design.NodeSlideshow: {
			design.Node{Type: design.NodeSlideshow, Props: map[string]string{"transition": "fade"}, Children: []design.Node{slide}},
			[]string{"studiora-slideshow", "has-fade", `class="slides"`, "Vocabulary slide content"},
			[]string{"<!-- wp:group ", "studiora-slideshow", "has-fade", `"className":"slides"`, "Vocabulary slide content"},
		},
		design.NodeSlide: {
			slide,
			[]string{`class="slide"`, `aria-roledescription="slide"`, "Vocabulary slide content"},
			[]string{"<!-- wp:group ", `"className":"slide"`, "Vocabulary slide content"},
		},
		design.NodeForm: {
			design.Node{Type: design.NodeForm, Props: map[string]string{"text": "Vocabulary send", "formEmail": "hello@example.org", "formThanks": "Vocabulary thanks"}, Children: []design.Node{question}},
			[]string{`<form class="studiora-form-body" action="mailto:hello@example.org"`, "Vocabulary form question</label>", "Vocabulary send</button>"},
			[]string{`"className":"studiora-form"`, `<p class="studiora-form-submit">Vocabulary send</p>`, `<p class="studiora-form-thanks">Vocabulary thanks</p>`},
		},
		design.NodeFormField: {
			question,
			[]string{`<div class="studiora-field is-field-email is-required">`, `<input type="email" maxlength="254" autocomplete="email"`, "Vocabulary form question</label>"},
			[]string{`"className":"studiora-field is-field-email is-required"`, `<p class="studiora-field-label">Vocabulary form question</p>`},
		},
		design.NodeChoice: {
			design.Node{Type: design.NodeChoice, Props: map[string]string{"text": "Vocabulary question", "choiceName": "amount", "choiceStyle": "separate"}, Children: []design.Node{
				option, {Type: design.NodeChoiceOption, Props: map[string]string{"text": "Other option"}},
			}},
			[]string{`<fieldset class="studiora-choice is-choice-separate" data-choice="amount">`, "Vocabulary question</legend>", `value="25" checked`, `value="Other option"`},
			[]string{"studiora-choice is-choice-separate studiora-name-amount", `<p class="studiora-choice-label">Vocabulary question</p>`, `<li class="studiora-value-25 is-chosen">Vocabulary option</li>`, "<li>Other option</li>"},
		},
		design.NodeChoiceOption: {
			option,
			[]string{`<label class="studiora-option"><input type="radio" name="studiora-choice-1" value="25" checked><span>Vocabulary option</span></label>`},
			[]string{`<li class="studiora-value-25 is-chosen">Vocabulary option</li>`},
		},
		design.NodeTabs: {
			design.Node{Type: design.NodeTabs, Props: map[string]string{"tabsStyle": "pill"}, Children: []design.Node{tab}},
			[]string{`class="studiora-tabs is-tabs-pill"`, `<details class="studiora-tab" open><summary>Vocabulary tab</summary>`, "Vocabulary tab content"},
			[]string{"<!-- wp:group ", "studiora-tabs is-tabs-pill", "<!-- wp:details ", "<summary>Vocabulary tab</summary>", "Vocabulary tab content"},
		},
		design.NodeTab: {
			tab,
			[]string{`<details class="studiora-tab" open><summary>Vocabulary tab</summary>`, "Vocabulary tab content"},
			[]string{"<!-- wp:details ", "studiora-tab", "<summary>Vocabulary tab</summary>", "Vocabulary tab content"},
		},
		design.NodeArea: {
			design.Node{Type: design.NodeArea, Props: map[string]string{"name": "vocabulary-widget"}, Children: []design.Node{paragraph(vocabularyWidget)}},
			[]string{`class="area area-vocabulary-widget"`, vocabularyWidget},
			[]string{"<!-- wp:template-part ", `"slug":"area-vocabulary-widget"`, vocabularyWidget},
		},
		design.NodeMap: {
			node: design.Node{Type: design.NodeMap, Props: map[string]string{
				"lat": "51.51", "lng": "-0.13", "zoom": "16", "height": "321px", "label": "Vocabulary location",
			}},
		},
		design.NodeEmbed: {
			node: design.Node{Type: design.NodeEmbed, Props: map[string]string{
				"provider": "youtube", "video": "dQw4w9WgXcQ", "title": "Vocabulary video", "ratio": "4:3", "start": "30",
			}},
		},
		design.NodePart: {
			design.Node{Type: design.NodePart, Props: map[string]string{"ref": "vocabulary-header"}},
			[]string{`class="part part-vocabulary-header"`, vocabularyHeader},
			[]string{"<!-- wp:template-part ", `"slug":"vocabulary-header"`, vocabularyHeader},
		},
		design.NodeContent: {
			design.Node{Type: design.NodeContent},
			[]string{`class="content is-constrained"`, vocabularyBody},
			[]string{"<!-- wp:post-content ", `"type":"constrained"`, vocabularyBody},
		},
		design.NodePageTitle: {
			design.Node{Type: design.NodePageTitle},
			[]string{`<h1 class="page-title">` + vocabularyTitle + "</h1>"},
			[]string{"<!-- wp:post-title ", `"level":1`},
		},
	}
}

func vocabularySource(t *testing.T) ports.Source {
	t.Helper()
	src := source(t)
	src.Year = 2031
	d := src.Design
	d.Meta.Description = vocabularyTagline
	d.Pages = []design.Page{{
		ID: "home", Slug: "home", Title: vocabularyTitle, Home: true, Status: design.PagePublished,
		Nodes: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": vocabularyBody}}},
	}}
	d.Parts = []design.Part{{
		ID: "vocabulary-header", Name: "Vocabulary header", Area: design.AreaHeader,
		Nodes: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": vocabularyHeader}}},
	}}
	d.Templates = []design.Template{{ID: "index", Name: "Vocabulary template", Nodes: []design.Node{{Type: design.NodeContent}}}}
	d.Menus = []design.Menu{{ID: "vocabulary-menu", Name: "Vocabulary menu", Items: []design.MenuItem{
		{Label: "Vocabulary menu item", Page: "home"},
	}}}
	return src
}

// placeVocabulary gives dependent nodes their required parents and points
// at the exact tested node, not the surrounding container.
func placeVocabulary(d *design.Document, n design.Node) string {
	nodePath := "/0"
	kind := n.Type
	for parent := design.Vocabulary[n.Type].Parent; parent != ""; parent = design.Vocabulary[n.Type].Parent {
		n = design.Node{Type: parent, Children: []design.Node{n}}
		if parent == design.NodeChoice {
			n.Props = map[string]string{"text": "Question", "choiceName": "answer"}
			n.Children = append(n.Children, design.Node{Type: design.NodeChoiceOption, Props: map[string]string{"text": "Another"}})
		}
		nodePath += "/0"
	}
	if kind == design.NodeFormField {
		n = design.Node{Type: design.NodeForm, Props: map[string]string{"text": "Send", "formEmail": "hello@example.org"}, Children: []design.Node{n}}
		nodePath += "/0"
	}
	switch {
	case kind == design.NodeArea:
		d.Parts[0].Nodes = []design.Node{n}
		d.Templates[0].Nodes = append(d.Templates[0].Nodes, design.Node{Type: design.NodePart, Props: map[string]string{"ref": d.Parts[0].ID}})
		return "part:" + d.Parts[0].ID + nodePath
	case kind == design.NodeContent:
		d.Templates[0].Nodes[0] = n
		return "template:index" + nodePath
	case design.Vocabulary[kind].TemplateOnly:
		d.Templates[0].Nodes = append([]design.Node{n}, d.Templates[0].Nodes...)
		return "template:index" + nodePath
	default:
		d.Pages[0].Nodes = []design.Node{n}
		return "page:home" + nodePath
	}
}

func compiledPage(t *testing.T, target ports.Target, out output, slug string) string {
	t.Helper()
	if isDrupal(out, slug) {
		return drupalPage(t, out, slug, "home")
	}
	if !isBlockTheme(out, slug) {
		return string(out.files[path.Join(slug, "index.html")])
	}
	root := wordpress.ContentRoot(slug)
	if raw := out.files[path.Join(root, wordpress.ContentFile)]; len(raw) > 0 {
		var content struct{ Pages []wordpress.LivePage }
		if err := json.Unmarshal(raw, &content); err != nil {
			t.Fatalf("decode compiled live pages: %v", err)
		}
		for _, page := range content.Pages {
			if page.ID == "home" {
				return page.Content
			}
		}
	} else {
		var content struct {
			Items []struct {
				Type string `xml:"post_type"`
				Slug string `xml:"post_name"`
				Body string `xml:"http://purl.org/rss/1.0/modules/content/ encoded"`
			} `xml:"channel>item"`
		}
		if err := xml.Unmarshal(out.files[path.Join(root, "content.xml")], &content); err != nil {
			t.Fatalf("decode %s portable content: %v", target.Info().ID, err)
		}
		for _, item := range content.Items {
			if item.Type == "page" && item.Slug == "home" {
				return item.Body
			}
		}
	}
	t.Fatal("compiled content is missing the home page")
	return ""
}

func vocabularyMarkup(t *testing.T, target ports.Target, out output, slug string, kind design.NodeType, nodePath string) string {
	t.Helper()
	if !isBlockTheme(out, slug) {
		return compiledPage(t, target, out, slug)
	}
	if kind == design.NodeArea {
		return string(out.files[path.Join(slug, "parts/vocabulary-header.html")]) + string(out.files[path.Join(slug, "parts/area-vocabulary-widget.html")])
	}
	if strings.HasPrefix(nodePath, "template:") {
		tpl := string(out.files[path.Join(slug, "templates/index.html")])
		switch kind {
		case design.NodePart:
			return tpl + string(out.files[path.Join(slug, "parts/vocabulary-header.html")])
		case design.NodeContent:
			return tpl + compiledPage(t, target, out, slug)
		default:
			return tpl
		}
	}
	return compiledPage(t, target, out, slug)
}

func TestEveryNodeTypeIsCompiledOrReported(t *testing.T) {
	samples := vocabularySamples()
	for _, target := range registeredTargets(t) {
		t.Run(target.Info().ID, func(t *testing.T) {
			for _, kind := range slices.Sorted(maps.Keys(design.Vocabulary)) {
				t.Run(string(kind), func(t *testing.T) {
					if checkS7Vocabulary(t, target, kind) {
						return
					}
					if kind == design.NodeLanguageSwitcher {
						src := source(t)
						src.Design.Site = &design.Site{Language: "en", Locales: []design.ContentLocale{{Tag: "fr", Label: "Français"}}}
						nodePath := placeVocabulary(src.Design, design.Node{Type: design.NodeLanguageSwitcher})
						src.Design.Pages = append(src.Design.Pages, design.Page{
							ID: "accueil", Slug: "accueil", Title: "Accueil", Status: design.PagePublished, TranslationOf: "home", Language: "fr",
						})
						if reportedNode(target, src, nodePath, "language-switcher") {
							return
						}
						out := compile(t, target, src)
						if isDrupal(out, src.Slug) {
							if !strings.Contains(compiledPage(t, target, out, src.Slug), "[studiora-languages]") {
								t.Fatal("language switcher neither rendered nor reported")
							}
							return
						}
						if !strings.Contains(string(out.files["coverage/index.html"]), `href="fr/" lang="fr"`) {
							t.Fatal("language switcher neither rendered nor reported")
						}
						return
					}
					sample, ok := samples[kind]
					if !ok {
						t.Fatal("design node type needs a rendered sample or exact Compatibility assertion")
					}
					if kind == design.NodeEmbed {
						t.Run("youtube", func(t *testing.T) { checkConsentNode(t, target, sample.node) })
						sample.node.Props = map[string]string{"provider": "vimeo", "video": "76979871", "title": "Vocabulary Vimeo video", "start": "45"}
						t.Run("vimeo", func(t *testing.T) { checkConsentNode(t, target, sample.node) })
						return
					}
					if kind == design.NodeMap {
						checkConsentNode(t, target, sample.node)
						return
					}
					src := vocabularySource(t)
					if kind == design.NodeDownloadList {
						src.Live = false // attachments belong to portable content, not live guest previews
						src.DownloadMetadata = map[string]ports.MediaInfo{"vocabulary-map.png": {Size: 69}}
					}
					nodePath := placeVocabulary(src.Design, sample.node)
					*src.Design = src.Design.ForWrite()
					out := compile(t, target, src)
					if reportedNode(target, src, nodePath, string(kind)) {
						return
					}
					want := sample.htmlParts
					if kind == design.NodeContactForm && isDrupal(out, src.Slug) {
						// Drupal's own form goes here.
						want = []string{`class="studiora-contact"`, "[studiora-contact|"}
					}
					if isBlockTheme(out, src.Slug) {
						want = sample.wpParts
						if kind == design.NodeContactForm && target.Info().ExportOnly {
							want = []string{"<!-- wp:html -->", `data-studiora-contact="1"`, "This form is not set up to receive messages yet."}
							if !slices.ContainsFunc(compatibility(target, src), func(issue design.Issue) bool {
								return issue.Path == nodePath && strings.Contains(issue.Message, "optional Studiora Contact")
							}) {
								t.Error("the exported contact form did not explain its optional companion")
							}
						}
					}
					markup := vocabularyMarkup(t, target, out, src.Slug, kind, nodePath)
					for _, fragment := range want {
						if !strings.Contains(markup, fragment) {
							t.Errorf("%s neither compiled %s at %s with %q nor reported the node", target.Info().ID, kind, nodePath, fragment)
						}
					}
				})
			}
		})
	}
}

func TestEveryCommonPropIsCompiledOrReported(t *testing.T) {
	// Use static group blocks to prove the ID reaches actual markup. Verify
	// it independently in each scope so one renderer path cannot mask another.
	for _, target := range registeredTargets(t) {
		t.Run(target.Info().ID, func(t *testing.T) {
			for _, field := range design.CommonProps {
				t.Run(field, func(t *testing.T) {
					if field != "anchor" && field != "filterLabels" {
						t.Fatal("design common prop needs a rendered sample or exact Compatibility assertion")
					}
					for _, scope := range []string{"page", "part", "template"} {
						t.Run(scope, func(t *testing.T) {
							src := vocabularySource(t)
							d := src.Design
							id := "vocabulary-" + scope + "-anchor"
							group := design.Node{Type: design.NodeGroup, Props: map[string]string{"tag": "section", field: id}}
							nodePath := "page:home/0"
							var wpFile string
							switch scope {
							case "page":
								d.Pages[0].Nodes = []design.Node{group}
							case "part":
								d.Parts[0].Nodes = []design.Node{group}
								d.Templates[0].Nodes = append(d.Templates[0].Nodes, design.Node{Type: design.NodePart, Props: map[string]string{"ref": d.Parts[0].ID}})
								nodePath, wpFile = "part:vocabulary-header/0", "parts/vocabulary-header.html"
							case "template":
								d.Templates[0].Nodes = append([]design.Node{group}, d.Templates[0].Nodes...)
								nodePath, wpFile = "template:index/0", "templates/index.html"
							}
							if reportedNode(target, src, nodePath, field) {
								return
							}
							*src.Design = src.Design.ForWrite()
							out := compile(t, target, src)
							markup := compiledPage(t, target, out, src.Slug)
							if isBlockTheme(out, src.Slug) && wpFile != "" {
								markup = string(out.files[path.Join(src.Slug, wpFile)])
							}
							idAttribute := regexp.MustCompile(`<section\b[^>]*\sid=["']` + regexp.QuoteMeta(id) + `["'][^>]*>`)
							if field == "filterLabels" {
								if class := cardfilter.Class(group); !strings.Contains(markup, class) && !reported(target, src, nodePath, field) {
									t.Errorf("%s neither wrote %s as a class at %s nor reported the field", target.Info().ID, field, nodePath)
								}
								return
							}
							if count := len(idAttribute.FindAllString(markup, -1)); count != 1 && !reported(target, src, nodePath, field) {
								t.Errorf("%s neither wrote %s as id=%q on the authored section at %s nor reported the field (found %d)", target.Info().ID, field, id, nodePath, count)
							}
						})
					}
				})
			}
		})
	}
}

var (
	openingTag = regexp.MustCompile(`(?i)<[a-z][\w-]*\b[^>]*>`)
	anchorTag  = regexp.MustCompile(`(?i)<a\b[^>]*>`)
	buttonTag  = regexp.MustCompile(`(?i)<button\b[^>]*>`)
	frameTag   = regexp.MustCompile(`(?i)<iframe\b`)
)

func attribute(markup, name string) string {
	pattern := regexp.MustCompile(`(?i)\s` + regexp.QuoteMeta(name) + `=["']([^"']+)["']`)
	if parts := pattern.FindStringSubmatch(markup); len(parts) > 1 {
		return html.UnescapeString(parts[1])
	}
	return ""
}

func hasAttribute(markup, name string) bool {
	return regexp.MustCompile(`(?i)\s` + regexp.QuoteMeta(name) + `(?:[\s=>]|/>)`).MatchString(markup)
}

func consentRoot(markup, label string) string {
	for _, tag := range openingTag.FindAllString(markup, -1) {
		if slices.Contains(strings.Fields(attribute(tag, "class")), "studiora-consent") &&
			attribute(tag, "role") == "group" && attribute(tag, "aria-label") == label {
			return tag
		}
	}
	return ""
}

func hasConsentButton(markup string) bool {
	for _, tag := range buttonTag.FindAllString(markup, -1) {
		if attribute(tag, "type") == "button" && hasAttribute(tag, "data-studiora-consent-button") && hasAttribute(tag, "hidden") {
			return true
		}
	}
	return false
}

func checkConsentNode(t *testing.T, target ports.Target, n design.Node) {
	t.Helper()
	src := vocabularySource(t)
	nodePath := placeVocabulary(src.Design, n)
	out := compile(t, target, src)
	kind := string(n.Type)
	if reportedNode(target, src, nodePath, kind) {
		return
	}
	provider := n.Prop("provider")
	label := n.Prop("title")
	if n.Type == design.NodeMap {
		provider, label = "openstreetmap", n.Prop("label")
	}
	markup := compiledPage(t, target, out, src.Slug)
	root := consentRoot(markup, label)
	if root == "" || !hasConsentFallback(markup, provider, n) || !hasConsentButton(markup) ||
		!validConsentDestination(attribute(root, "data-studiora-consent-url"), provider, n) || frameTag.MatchString(markup) {
		t.Errorf("%s neither compiled a labelled %s consent placeholder at %s with a fallback link, button and inert frame destination nor reported %s", target.Info().ID, provider, nodePath, kind)
	}
	if target.Info().ID == "html" { // the only one that draws the canvas
		src.Preview = true
		preview := compiledPage(t, target, compile(t, target, src), src.Slug)
		root := consentRoot(preview, label)
		if root == "" || !hasConsentFallback(preview, provider, n) || hasAttribute(root, "data-studiora-consent-url") ||
			buttonTag.MatchString(preview) || frameTag.MatchString(preview) || strings.Contains(preview, "<script") {
			t.Errorf("canvas did not preserve the script-free %s fallback at %s", provider, nodePath)
		}
	}
}

func hasConsentFallback(markup, provider string, n design.Node) bool {
	for _, anchor := range anchorTag.FindAllString(markup, -1) {
		if !hasAttribute(anchor, "data-studiora-consent-link") {
			continue
		}
		u, err := url.Parse(attribute(anchor, "href"))
		if err != nil || u.Scheme != "https" {
			continue
		}
		host := strings.TrimPrefix(u.Hostname(), "www.")
		switch provider {
		case "openstreetmap":
			if host == "openstreetmap.org" && u.Query().Get("mlat") == n.Prop("lat") && u.Query().Get("mlon") == n.Prop("lng") &&
				u.Fragment == "map="+n.Prop("zoom")+"/"+n.Prop("lat")+"/"+n.Prop("lng") {
				return true
			}
		case "youtube":
			if (host == "youtube.com" && u.Path == "/watch" && u.Query().Get("v") == n.Prop("video")) ||
				(host == "youtu.be" && u.Path == "/"+n.Prop("video")) {
				return true
			}
		case "vimeo":
			if host == "vimeo.com" && u.Path == "/"+n.Prop("video") {
				return true
			}
		}
	}
	return false
}

func validConsentDestination(raw, provider string, n design.Node) bool {
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" {
		return false
	}
	host := strings.TrimPrefix(u.Hostname(), "www.")
	params := u.Query()
	switch provider {
	case "openstreetmap":
		return host == "openstreetmap.org" && u.Path == "/export/embed.html" &&
			len(strings.Split(params.Get("bbox"), ",")) == 4 && params.Get("layer") == "mapnik" &&
			params.Get("marker") == n.Prop("lat")+","+n.Prop("lng")
	case "youtube":
		return host == "youtube-nocookie.com" && u.Path == "/embed/"+n.Prop("video") &&
			params.Get("start") == n.Prop("start") && params.Get("autoplay") == "1"
	case "vimeo":
		return host == "player.vimeo.com" && u.Path == "/video/"+n.Prop("video") &&
			params.Get("dnt") == "1" && params.Get("autoplay") == "1" && u.Fragment == "t="+n.Prop("start")+"s"
	}
	return false
}

var (
	videoFigure = regexp.MustCompile(`(?i)(<figure\b[^>]*>)\s*(<video\b[^>]*>)`)
	ratioRule   = regexp.MustCompile(`(?:^|[;{])\s*aspect-ratio\s*:\s*4\s*/\s*3\s*(?:[;}]|$)`)
)

func TestVideoRatioIsCompiledOrReported(t *testing.T) {
	for _, target := range registeredTargets(t) {
		t.Run(target.Info().ID, func(t *testing.T) {
			src := vocabularySource(t)
			src.Design.Pages[0].Nodes = []design.Node{{
				Type: design.NodeVideo, Props: map[string]string{"src": vocabularyClip, "ratio": "4:3"},
			}}
			if reportedNode(target, src, "page:home/0", "ratio") {
				return
			}
			out := compile(t, target, src)
			video := videoFigure.FindStringSubmatch(compiledPage(t, target, out, src.Slug))
			if len(video) != 3 || attribute(video[2], "src") != vocabularyClip {
				t.Fatal("compiled page is missing the authored video")
			}
			for _, tag := range video[1:] {
				if ratioRule.MatchString(attribute(tag, "style")) {
					return
				}
				for _, class := range strings.Fields(attribute(tag, "class")) {
					classSelector := regexp.MustCompile(`\.` + regexp.QuoteMeta(class) + `(?:[^\w-]|$)`)
					for _, rule := range strings.Split(out.css, "}") {
						if i := strings.LastIndex(rule, "{"); i >= 0 && classSelector.MatchString(rule[:i]) && ratioRule.MatchString(rule[i:]) {
							return
						}
					}
				}
			}
			if !reported(target, src, "page:home/0", "ratio") {
				t.Errorf("%s neither compiled video.ratio 4:3 on its video or figure at page:home/0 nor reported the field", target.Info().ID)
			}
		})
	}
}
