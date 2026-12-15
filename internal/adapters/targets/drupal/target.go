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
		Description: "Drupal 11 theme with native Twig regions and bundled design styles.",
		Kinds:       []project.Kind{project.KindSite, project.KindTheme},
	}
}

func (Target) Compatibility(src ports.Source) []design.Issue {
	if src.Design == nil {
		return nil
	}
	issues := []design.Issue{
		{Path: "target:drupal", Message: "Install the theme on Drupal 11 and assign the site's existing menu and blocks to the theme's regions. This file does not install Drupal or import content."},
	}
	for _, page := range src.Design.Pages {
		issues = append(issues, design.Issue{Path: "page:" + page.ID, Message: "Drupal theme export does not install page content."})
	}
	for _, part := range src.Design.Parts {
		issues = append(issues, design.Issue{Path: "part:" + part.ID, Message: "Drupal uses its native block regions; the authored region content is not installed."})
	}
	for _, tpl := range src.Design.Templates {
		issues = append(issues, design.Issue{Path: "template:" + tpl.ID, Message: "Drupal export uses its native page regions; the authored template is not itself installed."})
	}
	if site := src.Design.Site; site != nil {
		if site.Language != "" {
			issues = append(issues, design.Issue{Path: "site.language", Message: "Visitors will see the language configured in Drupal. Set the site's language in Drupal after installing the theme."})
		}
		if site.Direction != "" {
			issues = append(issues, design.Issue{Path: "site.direction", Message: "Drupal uses the text direction of the active language. Set that language's direction in Drupal; the theme cannot set it for the site."})
		}
		if site.Icon != "" {
			issues = append(issues, design.Issue{Path: "site.icon", Message: "The design's browser tab icon is not activated by this theme. Set the favicon in Drupal's theme settings after installation."})
		}
		if site.Thumbnail != "" {
			issues = append(issues, design.Issue{Path: "site.thumbnail", Message: "The design's preview image is not installed as the theme thumbnail. Add a preview image to the installed theme if you want it shown in the theme picker."})
		}
		if len(site.Locales) > 0 {
			issues = append(issues, design.Issue{Path: "site.locales", Message: "The theme does not install translated pages or navigation. Set up languages and link the published translations in Drupal."})
		}
		if site.CustomCSS != "" {
			issues = append(issues, design.Issue{Path: "site.customCss", Message: "Custom website styles are not applied by this theme. Add the styles to the installed Drupal theme if the site needs them."})
		}
		if site.CustomJS != "" {
			issues = append(issues, design.Issue{Path: "site.customJs", Message: "Custom website scripts do not run after installation. Review and install any scripts the site needs separately in Drupal."})
		}
		if site.SEO != nil {
			issues = append(issues, design.Issue{Path: "site.seo", Message: "The theme does not set the live site's search and sharing defaults. Set the public site address and metadata in Drupal."})
		}
		if site.Storefront.HasAssignments() {
			issues = append(issues, design.Issue{Path: "site.storefront", Message: "Shop, product, cart and checkout layouts are not assigned by this theme. Configure them in the destination's commerce tools."})
		}
	}
	if src.Design.Tokens.ScrollToTop {
		issues = append(issues, design.Issue{Path: "tokens.scrollToTop", Message: "The exported theme does not add a back-to-top link. Add one in your Drupal layout if visitors should be able to return to the top of the page."})
	}
	return append(issues, stylecss.FontIssues(src.Design.Tokens.Fonts, src.Assets)...)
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
	put("css/styles.css", []byte(css+"\n"+regionCSS))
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
	return []export.Bundle{{Kind: export.KindTheme, Root: root, Version: version, Files: theme}}, nil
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
