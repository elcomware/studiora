// Package drupal packages a neutral design's visual tokens as a Drupal
// theme. Drupal owns rendered regions, routing, menus and content.
package drupal

import (
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"path"
	"strings"

	static "studiora/internal/adapters/targets/html"
	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

const ID = "drupal"

type Target struct{}

var _ ports.Target = Target{}

func (Target) Info() ports.TargetInfo {
	return ports.TargetInfo{
		ID: ID, Name: "Drupal", Status: ports.TargetAvailable, ExportOnly: true,
		Capabilities: capabilities(),
		Description:  "Theme only: the look of the site, with your colours, fonts and page regions, for Drupal 11. Pages and menus are not in it, so you make those in Drupal.",
		Kinds:        []project.Kind{project.KindSite, project.KindTheme},
	}
}

func (Target) Compatibility(src ports.Source) []design.Issue {
	if src.Design == nil {
		return nil
	}
	issues := []design.Issue{
		{Path: "target:drupal", Message: "Install the theme on Drupal 11 and assign the site's existing menu and blocks to the theme's regions. This file does not install Drupal or import content."},
	}
	var reportSections func(string, []design.Node)
	reportSections = func(base string, nodes []design.Node) {
		for i, node := range nodes {
			at := fmt.Sprintf("%s/%d", base, i)
			if node.HasLabelIcon() {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at, Code: "label-icon-theme-only",
					Message: "Drupal theme export does not install this authored text or its decorative icon."})
			}
			if node.FAQMode() != "" {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at,
					Message: "Drupal theme export does not install this FAQ, its answer behavior, or its structured data."})
			}
			if node.Type == design.NodeList && (node.Prop("markerColor") != "" || node.Prop("markerScale") != "" || node.Prop("markerGap") != "") {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at, Code: "list-marker-theme-only",
					Message: "Drupal theme export does not install this authored list or its marker colour, size and spacing."})
			}
			if node.StepListStyle() != "" {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at, Code: "list-steps-theme-only",
					Message: "The Drupal theme does not install this authored step list or its connecting line."})
			}
			if node.ActiveListColumns() != 0 {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at, Code: "list-columns-theme-only", Message: listColumnsOmissionNote})
			}
			if node.ListInlineSeparator() != "" {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at, Code: "list-inline-theme-only", Message: listInlineOmissionNote})
			}
			if node.Type == design.NodePublishedPageList {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at, Code: "published-page-list-unsupported", Message: publishedPageListOmission})
			}
			if node.Type == design.NodeDownloadList {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at, Code: "download-list-theme-only",
					Message: "Drupal theme export does not install the authored download list or its file content."})
			}
			if name, _ := node.DownloadButton(); name != "" {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at, Code: "download-button-theme-only",
					Message: "Drupal theme export does not install this authored button or its file."})
			}
			if _, chosen := node.BackgroundChoice(); chosen {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at, Code: "background-choice-theme-only", Message: backgroundOmissionNote})
			}
			if node.FiltersCards() {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at, Code: "card-filter-theme-only", Message: cardFilterOmissionNote})
			}
			if _, visitors := node.VisitorListOptions(); visitors {
				issues = append(issues, design.Issue{Path: at, Code: "visitor-list-theme-only", Disposition: "omitted",
					Message: "Drupal theme export does not install this authored list or its visitor controls."})
			}
			if _, rich := node.ListItemDetails(); rich {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at, Code: "rich-list-theme-only", Message: richListOmissionNote})
			}
			if node.Type == design.NodeDescriptionList {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at, Code: "description-list-theme-only",
					Message: "The Drupal theme does not install authored description lists or their paired terms."})
			}
			if node.FeatureListWanted() {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at, Code: "feature-list-theme-only",
					Message: "Drupal theme export does not install this authored list or its written availability states."})
			}
			if node.ListItemMarker() != "" {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at, Code: "list-item-marker-theme-only",
					Message: "Drupal theme export does not install this authored list item or its individual marker."})
			}
			if node.Type == design.NodeListItem && len(node.Children) > 0 {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at, Message: nestedListOmissionNote})
			}
			if node.FollowsParentGridColumns() {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at, Code: "grid-follow-theme-only",
					Message: "The Drupal theme does not install this authored nested grid or its parent-column alignment."})
			}
			if node.SpannedGridPlacement() != nil {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at, Code: "grid-span-theme-only",
					Message: "The Drupal theme does not install this authored grid, its cell contents or its spans."})
			} else if _, _, ok := node.GridSize(); ok {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at, Message: gridOmissionNote})
			}
			if _, ok := node.AdaptiveGridMin(); ok {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at, Code: "adaptive-grid-theme-only",
					Message: "Drupal theme export does not install this authored adaptive grid or its cards."})
			}
			if node.DividerRecipe() {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at, Message: dividerOmissionNote})
			}
			if node.GalleryLayout() != "" {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at, Code: "gallery-theme-only",
					Message: galleryOmissionNote})
			}
			if node.ResourceMenu() {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at, Code: "resource-menu-theme-only",
					Message: "Drupal theme export does not install the authored resource list or its menu binding."})
			}
			if _, ok := node.Pricing(); ok {
				issues = append(issues, design.Issue{Disposition: "omitted", Path: at, Code: "pricing-theme-only",
					Message: "Drupal theme export does not install this pricing comparison or its billing switch."})
			}
			reportSections(at, node.Children)
		}
	}
	for _, page := range src.Design.Pages {
		issues = append(issues, design.Issue{Disposition: "omitted", Path: "page:" + page.ID, Message: "Drupal theme export does not install page content."})
		reportSections("page:"+page.ID, page.Nodes)
	}
	for _, part := range src.Design.Parts {
		issues = append(issues, design.Issue{Disposition: "omitted", Path: "part:" + part.ID, Message: "Drupal uses its native block regions; the authored region content is not installed."})
		reportSections("part:"+part.ID, part.Nodes)
	}
	for _, tpl := range src.Design.Templates {
		issues = append(issues, design.Issue{Disposition: "omitted", Path: "template:" + tpl.ID, Message: "Drupal export uses its native page regions; the authored template is not itself installed."})
		reportSections("template:"+tpl.ID, tpl.Nodes)
	}
	issues = append(issues, (Target{}).Info().UnsupportedSettings(src.Design)...)
	for _, issue := range src.Design.UnfinishedContent() {
		// No authored page or region nodes are installed with the theme.
		issue.Blocking = false
		issue.Disposition = "omitted"
		issues = append(issues, issue)
	}
	return append(issues, stylecss.FontIssues(src.Design.Tokens.Fonts, src.AssetSize)...)
}

func (Target) Compile(src ports.Source) ([]export.Bundle, error) {
	if src.Live || !src.Kind.HasDesign() {
		return nil, fmt.Errorf("drupal: this target supports theme export only")
	}
	if !project.ValidSlug(src.Slug) {
		return nil, fmt.Errorf("drupal: invalid project identifier")
	}
	root := machineName(src.Slug)
	src.Slug = root
	src.Kind = project.KindTheme // Drupal installs a theme, not a site or its content.
	styles, err := (static.Target{}).Compile(src)
	if err != nil {
		return nil, err
	}
	if len(styles) != 1 {
		return nil, fmt.Errorf("drupal: expected one stylesheet source")
	}
	theme := map[string][]byte{}
	put := func(name string, value []byte) { theme[path.Join(root, name)] = value }
	name := src.Name
	if name == "" {
		name = src.Design.Meta.Name
	}
	label, _ := json.Marshal(name)
	put(root+".info.yml", []byte(fmt.Sprintf(info, label, root)))
	put(root+".libraries.yml", []byte(library))
	css := strings.ReplaceAll(string(styles[0].Files[path.Join(root, static.Stylesheet)]), `url("assets/`, `url("../assets/`)
	put("css/styles.css", []byte(css+"\n"+regionCSS+stylecss.RegionGapCSS(src.Design.Tokens, ".studiora-drupal > * + *")))
	put("templates/layout/page.html.twig", []byte(pageRegions))
	for k, v := range styles[0].Files {
		if strings.HasPrefix(k, root+"/assets/") {
			theme[k] = v
		}
	}
	version := src.Version
	if version == "" {
		version = src.Design.Meta.Version
	}
	return []export.Bundle{{Kind: export.KindTheme, Root: root, Version: version, Files: theme, Media: styles[0].Media}}, nil
}

func machineName(slug string) string {
	name := "studiora_" + strings.ReplaceAll(slug, "-", "_")
	if len(name) <= 50 {
		return name
	}
	sum := sha256.Sum256([]byte(name))
	return fmt.Sprintf("%s_%x", strings.TrimRight(name[:41], "_"), sum[:4])
}

const info = `name: %s
type: theme
description: 'Native Drupal theme exported by Studiora.'
base theme: false
core_version_requirement: '^11'
libraries:
  - %s/global-styling
regions:
  header: Header
  primary_menu: Primary navigation
  breadcrumb: Breadcrumb
  highlighted: Highlighted
  content: Main content
  sidebar_first: Sidebar
  footer: Footer
`

const library = `global-styling:
  css:
    theme:
      css/styles.css: {}
`

const pageRegions = `<div class="studiora-drupal">
  {% if page.header or page.primary_menu %}
    <header class="studiora-region">
      {{ page.header }}
      {% if page.primary_menu %}<nav aria-label="{{ 'Primary navigation'|t }}">{{ page.primary_menu }}</nav>{% endif %}
    </header>
  {% endif %}
  {{ page.breadcrumb }}
  {{ page.highlighted }}
  <div class="studiora-content">
    <main id="main-content" tabindex="-1">
      {{ page.content }}
    </main>
    {% if page.sidebar_first %}<aside>{{ page.sidebar_first }}</aside>{% endif %}
  </div>
  {% if page.footer %}<footer class="studiora-region">{{ page.footer }}</footer>{% endif %}
</div>
`

const regionCSS = `.studiora-drupal { margin-inline: auto; }
.studiora-region, .studiora-content { width: min(100% - 2rem, var(--wide-width)); margin-inline: auto; }
.studiora-content { display: grid; gap: 1.5rem; }
.studiora-content main { min-width: 0; }
@media (min-width: 782px) {
  .studiora-content:has(> aside) { grid-template-columns: minmax(0, 1fr) minmax(12rem, 24%); }
}
`
