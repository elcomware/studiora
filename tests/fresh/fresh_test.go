//go:build fresh

// Package fresh proves the promise end to end for every project kind: what
// Studiora exports for WordPress (a theme compiled from the neutral design,
// or a plugin) installs and works on a stock WordPress that has never run
// Studiora or Playground.
//
//	go test -tags fresh -count=1 -v ./tests/fresh/
//
// Requires Docker. Uses the application services and real adapters; the
// live runtime is not involved because the target is a different WordPress.
package fresh

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/base64"
	"io"
	"maps"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"testing"
	"time"

	"studiora/internal/adapters/archive"
	"studiora/internal/adapters/fsstore"
	"studiora/internal/adapters/recents"
	"studiora/internal/adapters/starters"
	"studiora/internal/adapters/targets/html"
	"studiora/internal/adapters/targets/registry"
	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/adapters/targets/wordpress"
	"studiora/internal/application/projects"
	"studiora/internal/application/studio"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	embedded "studiora/starters"
	"studiora/tests/fidelity/fixtures/imagetext"
	"studiora/tests/fidelity/fixtures/regionprobe"
)

type clock struct{}

func (clock) Now() time.Time { return time.Now() }

type ids struct{}

func (ids) New() string { return "p_fresh" }

func repoRoot() string {
	_, file, _, _ := runtime.Caller(0)
	return filepath.Join(filepath.Dir(file), "..", "..")
}

func TestExportsWorkOnFreshWordPress(t *testing.T) {
	if _, err := exec.LookPath("docker"); err != nil {
		t.Skip("docker not installed")
	}
	root := repoRoot()
	companion := filepath.Join(root, "internal", "adapters", "targets", "wordpress", "companion", "studiora")
	fontData, err := os.ReadFile(filepath.Join(root, "frontend", "e2e", "fixtures", "studio-fixture.woff2.b64"))
	if err != nil {
		t.Fatal(err)
	}
	font, err := base64.StdEncoding.DecodeString(strings.TrimSpace(string(fontData)))
	if err != nil {
		t.Fatal(err)
	}

	cases := []struct {
		kind    project.Kind
		starter string
		install string // what verify.sh installs
		expect  string // must appear on the front page
		// style, if set, adds S1 styles to the design and returns more
		// strings the front page must contain.
		style func(d *design.Document) []string
		// assets are uploaded into the project before style runs.
		assets map[string][]byte
		// label names the subtest after kind/starter.
		label string
	}{
		{project.KindSite, "blank", "theme", "wp-block-site-title", nil, nil, ""},
		{project.KindSite, "simple", "theme", "wp-block-site-title", portableContent, map[string][]byte{"studiora-fixture.png": png, "studiora-gallery-second.png": png}, "content"},
		{project.KindTheme, "simple", "theme", `href="/about/"`, nil, nil, ""},
		{project.KindTheme, "simple", "theme", "wp-block-site-title", styleHeader, nil, "styled"},
		{project.KindTheme, "blank", "theme", "wp-block-site-title", assetHeader, map[string][]byte{"logo.png": png, "paper.png": png, "studio-fixture.woff2": font}, "assets"},
		{project.KindTheme, "simple", "theme", "wp-block-site-title", layoutPage, nil, "layout"},
		{project.KindTheme, "simple", "theme", "wp-block-site-title", siteSettings,
			map[string][]byte{"icon.png": png, "paper.png": png, "preview.png": png, "depth.webm": regionprobe.VideoBytes()}, "site-settings"},
		{project.KindTheme, "simple", "theme", "wp-block-site-title", consentHeader, nil, "consent"},
		{project.KindTheme, "simple", "theme", "wp-block-site-title", postTemplates, nil, "post-templates"},
		// The gallery starters (R14) with the assets they ship.
		{project.KindTheme, "business", "theme", "/assets/mark.svg", nil, nil, ""},
		{project.KindTheme, "agency", "theme", "wp-block-site-title", nil, nil, ""},
		{project.KindTheme, "portfolio", "theme", "studiora-slideshow.js", nil, nil, ""},
		{project.KindTheme, "restaurant", "theme", "/assets/juniper-mark.svg", nil, nil, ""},
		{project.KindPlugin, "wp-block-plugin", "plugin", "", nil, nil, ""},
	}
	for _, c := range cases {
		name := string(c.kind) + "/" + c.starter
		if c.label != "" {
			name += "/" + c.label
		}
		t.Run(name, func(t *testing.T) {
			ctx := context.Background()
			reg := registry.New().Add(wordpress.Target{}, nil).Add(html.Target{}, nil)
			store := &fsstore.Store{}
			ps := &projects.Service{
				Store: store, Recents: &recents.File{Path: filepath.Join(t.TempDir(), "r.json")},
				Starters: starters.New(embedded.Designs, embedded.Plugins), Targets: reg, Clock: clock{}, IDs: ids{},
			}
			sum, err := ps.Create(ctx, projects.CreateRequest{
				Kind: c.kind, Name: "Fresh " + string(c.kind), Target: wordpress.ID, StarterID: c.starter, ParentDir: t.TempDir(),
			})
			if err != nil {
				t.Fatal(err)
			}
			ss := &studio.Service{Store: store, Designs: store, Targets: reg, Archiver: archive.Zip{}, Clock: clock{}}
			expects := []string{c.expect}
			for _, name := range slices.Sorted(maps.Keys(c.assets)) {
				if _, err := ss.AddAsset(ctx, sum.Dir, name, c.assets[name]); err != nil {
					t.Fatal(err)
				}
			}
			if c.style != nil {
				ws, err := ss.Load(ctx, sum.Dir)
				if err != nil {
					t.Fatal(err)
				}
				d := *ws.Design
				expects = append(expects, c.style(&d)...)
				if _, err := ss.SaveDesign(ctx, sum.Dir, d); err != nil {
					t.Fatal(err)
				}
			}
			res, err := ss.ExportAs(ctx, sum.Dir, wordpress.ID)
			if err != nil {
				t.Fatal(err)
			}
			want := 1
			if c.kind == project.KindSite {
				want = 2
			}
			if c.label == "content" {
				want++ // the project uses the optional contact delivery plugin
			}
			if len(res.Artifacts) != want {
				t.Fatalf("artifacts = %+v", res.Artifacts)
			}
			args := append([]string{c.install, res.Artifacts[0].Path, companion}, expects...)
			cmd := exec.CommandContext(ctx, filepath.Join(root, "tests", "fresh", "verify.sh"), args...)
			siteSettingsFlag, consentFlag, postTemplatesFlag, imageSizesFlag := "0", "0", "0", "0"
			contentDir, contactZip := "", ""
			switch c.label {
			case "content":
				folders, err := ss.ExportTo(ctx, sum.Dir, wordpress.ID, studio.ExportOptions{Folder: true, Dest: t.TempDir()})
				if err != nil || len(folders.Artifacts) != 3 || folders.Artifacts[1].Kind != "content" || folders.Artifacts[2].Kind != "plugin" {
					t.Fatalf("portable content folder: %+v %v", folders, err)
				}
				contentDir = folders.Artifacts[1].Path
				contactZip = res.Artifacts[2].Path
			case "assets":
				imageSizesFlag = "1"
			case "site-settings":
				checkThemeScreenshot(t, res.Artifacts[0].Path)
				siteSettingsFlag = "1"
			case "consent":
				consentFlag = "1"
			case "post-templates":
				postTemplatesFlag = "1"
			}
			cmd.Env = append(os.Environ(),
				"STUDIORA_FRESH_SITE_SETTINGS="+siteSettingsFlag,
				"STUDIORA_FRESH_IMAGE_SIZES="+imageSizesFlag,
				"STUDIORA_FRESH_CONSENT="+consentFlag,
				"STUDIORA_FRESH_POST_TEMPLATES="+postTemplatesFlag,
				"STUDIORA_FRESH_CONTENT_DIR="+contentDir,
				"STUDIORA_FRESH_CONTACT_ZIP="+contactZip,
			)
			cmd.Stdout, cmd.Stderr = os.Stdout, os.Stderr
			if err := cmd.Run(); err != nil {
				t.Fatalf("fresh WordPress verification failed: %v", err)
			}
		})
	}
}

func portableContent(d *design.Document) []string {
	d.Site = &design.Site{SEO: &design.SiteSEO{BaseURL: "https://static.example.test/studio/", ShareImage: "assets/studiora-fixture.png"}}
	d.Pages[0].Title = "Imported Studiora Home"
	d.Pages[0].SEO = &design.PageSEO{Title: "Fresh launch search title", Description: "Native discovery description"}
	d.Pages[1].SEO = &design.PageSEO{NoIndex: true}
	composition := imagetext.Group("right")
	composition.Children[0].Children[0].Props["src"] = "assets/studiora-fixture.png"
	cover := imagetext.Behind()
	cover.Props["anchor"] = "fresh-image-text-behind"
	cover.Props["imageTextTreatment"] = "frosted"
	cover.Children[0].Children[0].Props["src"] = "assets/studiora-fixture.png"
	plainCover := imagetext.Behind()
	plainCover.Props["anchor"] = "fresh-image-text-plain"
	plainCover.Props["imageTextTreatment"] = "plain"
	plainCover.Children[0].Children[0].Props["src"] = "assets/studiora-fixture.png"
	edge := imagetext.Group("left")
	edge.Props["anchor"] = "fresh-image-text-edge"
	edge.Props["containerWidth"] = "full"
	edge.Props["imageTextBleed"] = "true"
	edge.Children[0].Children[0].Props["src"] = "assets/studiora-fixture.png"
	d.Pages[0].Nodes = append(d.Pages[0].Nodes,
		composition,
		cover,
		plainCover,
		edge,
		design.Node{Type: design.NodeColumns, Props: map[string]string{
			"anchor": "fresh-column-separators", "columnSeparators": "true",
		}, Children: []design.Node{
			{Type: design.NodeColumn, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "First separator column"}}}},
			{Type: design.NodeColumn, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Second separator column"}}}},
		}},
		design.Node{Type: design.NodeColumns, Props: map[string]string{"anchor": "fresh-inserted-column"}, Children: []design.Node{
			{Type: design.NodeColumn, Props: map[string]string{"width": "37.5%"}, Children: []design.Node{
				{Type: design.NodeParagraph, Props: map[string]string{"text": "Before empty native column"}},
			}},
			{Type: design.NodeColumn, Props: map[string]string{"width": "37.5%"}},
			{Type: design.NodeColumn, Props: map[string]string{"width": "25%"}, Children: []design.Node{
				{Type: design.NodeParagraph, Props: map[string]string{"text": "After empty native column"}},
			}},
		}},
		design.Node{Type: design.NodeGroup, Props: map[string]string{"anchor": "fresh-adjacent-row-stack", "layout": "stack", "containerWidth": "wide"}, Children: []design.Node{
			{Type: design.NodeColumns, Props: map[string]string{"anchor": "fresh-adjacent-original-row", "containerWidth": "wide"}, Children: []design.Node{
				{Type: design.NodeColumn, Children: []design.Node{
					{Type: design.NodeParagraph, Props: map[string]string{"text": "Original left row content"}},
				}},
				{Type: design.NodeColumn, Children: []design.Node{
					{Type: design.NodeParagraph, Props: map[string]string{"text": "Original right row content"}},
				}},
			}},
			{Type: design.NodeColumns, Children: []design.Node{
				{Type: design.NodeColumn},
				{Type: design.NodeColumn},
			}},
		}},
		design.Node{Type: design.NodeColumns, Props: map[string]string{"anchor": "fresh-resized-column-pair"}, Children: []design.Node{
			{Type: design.NodeColumn, Props: map[string]string{"width": "25%"}, Children: []design.Node{
				{Type: design.NodeParagraph, Props: map[string]string{"text": "Unchanged native neighbour"}},
			}},
			{Type: design.NodeColumn, Props: map[string]string{"width": "46%"}, Children: []design.Node{
				{Type: design.NodeParagraph, Props: map[string]string{"text": "First locally resized column"}},
			}},
			{Type: design.NodeColumn, Props: map[string]string{"width": "29%"}, Children: []design.Node{
				{Type: design.NodeParagraph, Props: map[string]string{"text": "Second locally resized column"}},
			}},
		}},
		design.Node{Type: design.NodeColumns, Props: map[string]string{"anchor": "fresh-moved-source"}, Children: []design.Node{
			{Type: design.NodeColumn, Props: map[string]string{"width": "50%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Source first stayed"}}}},
			{Type: design.NodeColumn, Props: map[string]string{"width": "50%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Source last stayed"}}}},
		}},
		design.Node{Type: design.NodeColumns, Props: map[string]string{"anchor": "fresh-moved-target"}, Children: []design.Node{
			{Type: design.NodeColumn, Props: map[string]string{"width": "25%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Target unchanged before"}}}},
			{Type: design.NodeColumn, Props: map[string]string{"width": "25%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Moved native column copy"}}}},
			{Type: design.NodeColumn, Props: map[string]string{"width": "25%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Target donor copy"}}}},
			{Type: design.NodeColumn, Props: map[string]string{"width": "25%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Target unchanged after"}}}},
		}},
		design.Node{Type: design.NodeColumns, Props: map[string]string{"anchor": "fresh-duplicate-original"}, Children: []design.Node{
			{Type: design.NodeColumn, Props: map[string]string{"width": "35%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Repeatable native left"}}}},
			{Type: design.NodeColumn, Props: map[string]string{"width": "65%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Repeatable native right"}}}},
		}},
		design.Node{Type: design.NodeColumns, Children: []design.Node{
			{Type: design.NodeColumn, Props: map[string]string{"width": "35%"}},
			{Type: design.NodeColumn, Props: map[string]string{"width": "65%"}},
		}},
		design.Node{Type: design.NodeColumns, Children: []design.Node{
			{Type: design.NodeColumn, Props: map[string]string{"width": "35%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Repeatable native left"}}}},
			{Type: design.NodeColumn, Props: map[string]string{"width": "65%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Repeatable native right"}}}},
		}},
		design.Node{Type: design.NodeColumns, Props: map[string]string{"anchor": "fresh-phone-keep", "mobileColumns": "keep", "columnSeparators": "true"}, Children: []design.Node{
			{Type: design.NodeColumn, Props: map[string]string{"width": "35%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "First native phone column"}}}},
			{Type: design.NodeColumn, Props: map[string]string{"width": "65%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Secondnativephonecolumnwithanunbrokenlocalisedlabel"}}}},
		}},
		design.Node{Type: design.NodeColumns, Props: map[string]string{"anchor": "fresh-phone-pairs", "mobileColumns": "pairs", "columnSeparators": "true", "containerWidth": "content"}, Children: []design.Node{
			{Type: design.NodeColumn, Props: map[string]string{"width": "25%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "First native pair"}}}},
			{Type: design.NodeColumn, Props: map[string]string{"width": "50%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Second native pair"}}}},
			{Type: design.NodeColumn, Props: map[string]string{"width": "25%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Odd last native pair"}}}},
		}},
		design.Node{Type: design.NodeColumns, Props: map[string]string{"anchor": "fresh-phone-scroll", "mobileColumns": "scroll", "columnSeparators": "true"}, Children: []design.Node{
			{Type: design.NodeColumn, Props: map[string]string{"width": "25%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "First native scrolling card"}}}},
			{Type: design.NodeColumn, Props: map[string]string{"width": "50%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Second native scrolling card"}}}},
			{Type: design.NodeColumn, Props: map[string]string{"width": "25%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Third native scrolling card"}}}},
		}},
		design.Node{Type: design.NodeTable, Props: map[string]string{"anchor": "fresh-grid-converted-table", "header": "true"}, Children: []design.Node{
			{Type: design.NodeTableRow, Children: []design.Node{
				{Type: design.NodeTableCell, Props: map[string]string{"text": "Term"}},
				{Type: design.NodeTableCell, Props: map[string]string{"text": "Meaning", "rich": "<em>Meaning</em>"}},
			}},
			{Type: design.NodeTableRow, Children: []design.Node{
				{Type: design.NodeTableCell, Props: map[string]string{"text": "Élan"}},
				{Type: design.NodeTableCell, Props: map[string]string{"text": "Impulse"}},
			}},
		}},
		design.Node{Type: design.NodeTable, Props: map[string]string{"anchor": "fresh-spreadsheet-table", "header": "true"}, Children: []design.Node{
			{Type: design.NodeTableRow, Children: []design.Node{
				{Type: design.NodeTableCell, Props: map[string]string{"text": "Spreadsheet item"}},
				{Type: design.NodeTableCell, Props: map[string]string{"text": "Spreadsheet budget"}},
			}},
			{Type: design.NodeTableRow, Children: []design.Node{
				{Type: design.NodeTableCell, Props: map[string]string{"text": "Joël"}},
				{Type: design.NodeTableCell, Props: map[string]string{"text": "=SUM(A1:A2)"}},
			}},
			{Type: design.NodeTableRow, Children: []design.Node{
				{Type: design.NodeTableCell, Props: map[string]string{"text": "<b>Literal</b>"}},
				{Type: design.NodeTableCell, Props: map[string]string{"text": "3"}},
			}},
		}},
		design.Node{Type: design.NodeColumns, Props: map[string]string{"anchor": "fresh-copied-widths"}, Children: []design.Node{
			{Type: design.NodeColumn, Props: map[string]string{"width": "25%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Copied width source"}}}},
			{Type: design.NodeColumn, Props: map[string]string{"width": "25%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Copied width destination"}}}},
			{Type: design.NodeColumn, Props: map[string]string{"width": "50%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Opt-in balanced width"}}}},
		}},
		design.Node{Type: design.NodeColumns, Props: map[string]string{"anchor": "fresh-distributed-widths"}, Children: []design.Node{
			{Type: design.NodeColumn, Props: map[string]string{"width": "37.5%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "First distributed native column"}}}},
			{Type: design.NodeColumn, Props: map[string]string{"width": "37.5%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Second distributed native column"}}}},
			{Type: design.NodeColumn, Props: map[string]string{"width": "25%"}, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Unselected native width"}}}},
		}},
		design.Node{Type: design.NodeColumns, Props: map[string]string{"anchor": "fresh-native-align-row", "alignItems": "start"}, Children: []design.Node{
			{Type: design.NodeColumn, Props: map[string]string{"width": "50%"}, Children: []design.Node{
				{Type: design.NodeParagraph, Props: map[string]string{"text": "Tall first native column"}},
				{Type: design.NodeParagraph, Props: map[string]string{"text": "Tall native column second line"}},
				{Type: design.NodeParagraph, Props: map[string]string{"text": "Tall native column third line"}},
			}},
			{Type: design.NodeColumn, Props: map[string]string{"width": "25%", "alignSelf": "center", "alignSelf@mobile": "auto"}, Children: []design.Node{
				{Type: design.NodeParagraph, Props: map[string]string{"text": "Centred native column copy"}},
			}},
			{Type: design.NodeColumn, Props: map[string]string{"width": "25%"}, Children: []design.Node{
				{Type: design.NodeParagraph, Props: map[string]string{"text": "Unchanged aligned neighbour"}},
			}},
		}},
		design.Node{Type: design.NodeGroup, Props: map[string]string{
			"tag": "section", "sectionCategory": "faq", "sectionFrame": "editorial",
		}, Children: []design.Node{
			{Type: design.NodeGroup, Props: map[string]string{"sectionSlot": "lead"}, Children: []design.Node{
				{Type: design.NodeHeading, Props: map[string]string{"text": "Native ready-made section"}},
			}},
			{Type: design.NodeGroup, Props: map[string]string{"sectionSlot": "body"}, Children: []design.Node{
				{Type: design.NodeDetails, Props: map[string]string{"summary": "An editable section question"}, Children: []design.Node{
					{Type: design.NodeParagraph, Props: map[string]string{"text": "An editable section answer."}},
				}},
			}},
			{Type: design.NodeParagraph, Props: map[string]string{"text": "Independent authored block."}},
		}},
		design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "Portable Studiora content"}},
		design.Node{Type: design.NodeList, Props: map[string]string{"marker": "check"}, Children: []design.Node{
			{Type: design.NodeListItem, Props: map[string]string{"text": "Native marked list item"}},
		}},
		design.Node{Type: design.NodeImage, Props: map[string]string{"src": "assets/studiora-fixture.png", "alt": "Imported test asset", "caption": "Harbour at sunrise", "captionPlacement": "overlay", "captionTone": "blue"}},
		design.Node{Type: design.NodeDetails, Props: map[string]string{"summary": "Delivery information"}, Children: []design.Node{
			{Type: design.NodeParagraph, Props: map[string]string{"text": "Ships in two days."}},
		}},
		questionsFixture(),
		heroFormFixture(d.Pages[1].ID),
		heroSliderFixture(),
		pricingFixture(),
		galleryFixture(),
		dividerFixture(),
		gridFixture(),
		spannedGridFixture(),
		followGridFixture(),
		nestedListFixture(),
		itemMarkerFixture(),
		featureStateFixture(),
		descriptionListFixture(),
		stepTimelineFixture(),
		opticalListFixture(),
		balancedListFixture(),
		pastedNativeListFixture(),
		inlineListFixture(),
	)
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, selectedListConversionFixture()...)
	*d = d.ForWrite()
	d.Pages[2].Title = "Private Studiora Draft"
	d.Pages[2].Status = design.PageDraft
	d.Menus[0].Name = "Imported Studiora Navigation"
	d.Pages[1].Nodes = append(d.Pages[1].Nodes, design.Node{
		Type: design.NodeHeading, Props: map[string]string{"text": "Imported Company Story", "anchor": "company-story"},
	})
	d.Menus[0].Items[0].Items = []design.MenuItem{{Label: "Imported nested link", Page: d.Pages[1].ID, Anchor: "company-story"}}
	return nil
}

// styleHeader gives the header's first node box styles and a tablet
// override; a stock WordPress must serve the class on the block and the
// rule from theme.json styles.css, with no plugin.
func styleHeader(d *design.Document) []string {
	d.Tokens.Spacing = []design.Size{{Slug: "roomy", Name: "Roomy", Value: "2.5rem"}}
	n := &d.Parts[0].Nodes[0]
	if n.Props == nil {
		n.Props = map[string]string{}
	}
	n.Props["padding"] = "roomy"
	n.Props["padding@tablet"] = "3rem"
	n.Props["alignItems"] = "start"
	n.Children = append(n.Children, design.Node{Type: design.NodeButton, Props: map[string]string{
		"text": "Read our story", "url": "/about/", "alignSelf": "end",
	}})
	cls := stylecss.Class(*n)
	// S2: a sticky header with tagline, social links and a copyright line.
	d.Meta.Description = "Fresh from the oven"
	d.Parts[0].Sticky = true
	d.Parts[0].Nodes = append(d.Parts[0].Nodes,
		design.Node{Type: design.NodeSiteTagline},
		design.Node{Type: design.NodeSocialLinks, Children: []design.Node{
			{Type: design.NodeSocialLink, Props: map[string]string{"service": "mastodon", "url": "https://mastodon.social/@fresh"}},
		}},
		design.Node{Type: design.NodeCopyright, Props: map[string]string{"holder": "Fresh Bakers"}},
		// S3: content elements and rich text.
		design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "Hot bread daily", "rich": "Hot <strong>bread</strong> daily"}},
		design.Node{Type: design.NodeList, Children: []design.Node{{Type: design.NodeListItem, Props: map[string]string{"text": "Rye"}}}},
		design.Node{Type: design.NodeQuote, Props: map[string]string{"text": "Best loaf", "cite": "Ann"}},
		design.Node{Type: design.NodeSeparator},
		design.Node{Type: design.NodeIcon, Props: map[string]string{"name": "leaf", "label": "Organic"}},
		design.Node{Type: design.NodeTable, Props: map[string]string{"header": "true"}, Children: []design.Node{
			{Type: design.NodeTableRow, Children: []design.Node{{Type: design.NodeTableCell, Props: map[string]string{"text": "Loaf"}}}},
		}},
	)
	return []string{
		`<p class="site-tagline`, "Fresh from the oven</p>",
		"wp-block-social-links", `href="https://mastodon.social/@fresh"`,
		`<p class="copyright`, "Fresh Bakers</p>", "is-position-sticky",
		"Hot <strong>bread</strong> daily", `class="wp-block-list"`, "<cite>Ann</cite>", "wp-block-separator",
		`aria-label="Organic"`, "<th>Loaf</th>",
		cls,
		"--wp--preset--spacing--roomy: 2.5rem",
		":root ." + cls + " { padding: var(--wp--preset--spacing--roomy); align-items: flex-start; }",
		"Read our story", "align-self: flex-end",
		":root ." + cls + " { padding: 3rem; }",
	}
}

// png is a valid 2×2 image, so the project accepts it as an upload.
var png, _ = base64.StdEncoding.DecodeString("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEUlEQVR4nGO44KDwH4QZYAwATdQIvRWQnNYAAAAASUVORK5CYII=")

// assetHeader puts an uploaded logo in the header and an uploaded image
// behind the page: the theme must ship both and point at them wherever
// WordPress is installed (ADR 0014).
func assetHeader(d *design.Document) []string {
	d.Tokens.Fonts[0].Source = "assets/studio-fixture.woff2"
	d.Tokens.Base.Font = d.Tokens.Fonts[0].Slug
	d.Tokens.Body = map[string]string{"backgroundImage": "assets/paper.png"}
	d.Parts[0].Nodes = append(d.Parts[0].Nodes,
		design.Node{Type: design.NodeSiteLogo, Props: map[string]string{"src": "assets/logo.png", "alt": "Fresh logo"}},
		design.Node{Type: design.NodeImage, Props: map[string]string{"src": "assets/paper.png", "alt": "Fresh sized asset"}})
	return []string{"/assets/logo.png", `alt="Fresh logo"`, "studiora-assets.css", "@font-face", "/assets/studio-fixture.woff2"}
}

// layoutPage adds the S4 layout nodes: a fading slideshow in the header, and
// a left sidebar on every template holding a widget area, plus the R2
// back-to-top button. A stock WordPress
// must render the slides, load the slideshow script, place the sidebar and
// show the area's default content from its template part.
func layoutPage(d *design.Document) []string {
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{
		Type: design.NodeSlideshow, Props: map[string]string{"transition": "fade"},
		Children: []design.Node{
			{Type: design.NodeSlide, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Warm rolls"}}}},
			{Type: design.NodeSlide, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Sourdough"}}}},
		},
	})
	d.Parts = append(d.Parts, design.Part{ID: "sidebar", Name: "Sidebar", Area: design.AreaSidebar, Nodes: []design.Node{{
		Type: design.NodeArea, Props: map[string]string{"name": "hours", "label": "Opening hours"},
		Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Open 8 to 18"}}},
	}}})
	for i := range d.Templates {
		d.Templates[i].Sidebar = &design.TemplateSidebar{Part: "sidebar", Side: "left", Width: "18rem"}
	}
	// R2: the back-to-top button, printed by the theme's functions.php.
	d.Tokens.ScrollToTop = true
	return []string{
		`<a class="to-top" href="#" aria-label="Back to top">`, ":root .to-top { position: fixed;",
		"studiora-slideshow has-fade", "Warm rolls", "Sourdough", "studiora-slideshow.js",
		"with-sidebar sidebar-left", "flex-basis:18rem", "Open 8 to 18",
	}
}

// consentHeader exercises named native blocks and consent placeholders in
// a theme part that stock WordPress renders without importing any pages.
func consentHeader(d *design.Document) []string {
	header := &d.Parts[0]
	header.Nodes = append(header.Nodes,
		design.Node{Type: design.NodeSiteTitle, Props: map[string]string{"anchor": "fresh-site-title"}},
		design.Node{Type: design.NodeGroup, Props: map[string]string{"tag": "section", "anchor": "fresh-hours", "rotate": "-9", "animation": "rise", "animationDelay": "300"}},
		design.Node{Type: design.NodeMap, Props: map[string]string{"anchor": "fresh-map", "lat": "51.5074", "lng": "-0.1278", "label": "Fresh Bakery"}},
		design.Node{Type: design.NodeEmbed, Props: map[string]string{"provider": "youtube", "video": "dQw4w9WgXcQ", "title": "Fresh from the oven", "ratio": "1:1", "start": "30"}},
		design.Node{Type: design.NodeEmbed, Props: map[string]string{"provider": "vimeo", "video": "76979871", "title": "Rolling dough", "ratio": "4:3"}},
	)
	for i := range d.Templates {
		for j := range d.Templates[i].Nodes {
			node := &d.Templates[i].Nodes[j]
			if node.Type == design.NodePart && node.Prop("ref") == header.ID {
				node.Props["anchor"] = "fresh-header"
			}
		}
	}
	return []string{
		`id="fresh-site-title"`, `id="fresh-header"`, `id="fresh-hours"`, `id="fresh-map"`,
		"Open in OpenStreetMap", "Watch on YouTube", "Watch on Vimeo",
		"studiora-ratio-1-1", "studiora-ratio-4-3",
		"rotate: -9deg", "animation-name: studiora-enter-rise", "animation-delay: 300ms",
	}
}

// postTemplates uses native WordPress routing. The stock verifier seeds
// real posts and a category after activation, before installing the companion.
func postTemplates(d *design.Document) []string {
	header := design.Node{Type: design.NodePart, Props: map[string]string{"ref": d.Parts[0].ID}}
	crumbs := design.Node{Type: design.NodeBreadcrumbs, Props: map[string]string{"home": "Stock home", "separator": "»"}}
	title := design.Node{Type: design.NodePostTitle, Props: map[string]string{"level": "2", "link": "true"}}
	d.Templates = append(d.Templates,
		design.Template{ID: "single", Name: "Post", Nodes: []design.Node{
			header, crumbs, {Type: design.NodePostTitle, Props: map[string]string{"level": "1"}},
			{Type: design.NodePostDate}, {Type: design.NodePostAuthor}, {Type: design.NodePostCategories}, {Type: design.NodeContent},
		}},
		design.Template{ID: "archive", Name: "Archive", Nodes: []design.Node{
			header, crumbs, {Type: design.NodePageTitle},
			{Type: design.NodePostList, Props: map[string]string{"source": "current", "layout": "grid", "columns": "3"},
				Children: []design.Node{title, {Type: design.NodePostExcerpt, Props: map[string]string{"words": "13"}}}},
			{Type: design.NodePagination, Props: map[string]string{"style": "numbers"}},
		}},
	)
	return nil
}

// siteSettings exercises the theme's own hooks without the companion plugin.
func siteSettings(d *design.Document) []string {
	d.Site = &design.Site{
		Icon: "assets/icon.png", Thumbnail: "assets/preview.png",
		CustomCSS: ":root { --fresh-settings: ready; }", CustomJS: "document.documentElement.dataset.freshSettings = 'ready';",
	}
	d.Tokens.Body = map[string]string{
		"backgroundImage": "assets/paper.png", "backgroundAttachment": "fixed", "backgroundVideo": "assets/depth.webm",
	}
	header := &d.Parts[0]
	header.Sticky, header.Overlay = true, true
	node := &header.Nodes[0]
	if node.Props == nil {
		node.Props = map[string]string{}
	}
	node.Props["backgroundVideo"] = "assets/depth.webm"
	node.Props["gradientFrom"] = d.Tokens.Base.Text
	node.Props["gradientTo"] = d.Tokens.Base.Background
	node.Props["texture"] = "dots"
	return []string{
		"studiora-header-overlay", "is-position-sticky", "studiora-assets.css", "studiora-custom.css", "studiora-custom.js",
		"/assets/icon.png", "/assets/depth.webm",
	}
}

func checkThemeScreenshot(t *testing.T, file string) {
	t.Helper()
	z, err := zip.OpenReader(file)
	if err != nil {
		t.Fatal(err)
	}
	defer z.Close()
	for _, entry := range z.File {
		if strings.Count(entry.Name, "/") != 1 || !strings.HasSuffix(entry.Name, "/screenshot.png") {
			continue
		}
		r, err := entry.Open()
		if err != nil {
			t.Fatal(err)
		}
		defer r.Close()
		image, err := io.ReadAll(r)
		if err != nil {
			t.Fatal(err)
		}
		if !bytes.Equal(image, png) {
			t.Fatal("exported screenshot.png differs from the uploaded PNG")
		}
		return
	}
	t.Fatal("theme archive is missing its root screenshot.png")
}
