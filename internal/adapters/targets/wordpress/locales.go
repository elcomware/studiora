package wordpress

import (
	"crypto/sha256"
	_ "embed"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"path"
	"strings"

	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

const (
	localeMeta        = "_studiora_locale_identity"
	pageLanguageMeta  = "_studiora_page_language"
	pageDirectionMeta = "_studiora_page_direction"
	pageHomeMeta      = "_studiora_page_home"
	pageGroupMeta     = "_studiora_page_group"
	pageLabelMeta     = "_studiora_page_language_name"
)

type portableLocalePage struct {
	Identity string `json:"identity"`
	Language string `json:"language"`
	Group    string `json:"group"`
	Title    string `json:"title"`
}

type portableLocalePlan struct {
	Version   int                  `json:"version"`
	Languages []string             `json:"languages"`
	Pages     []portableLocalePage `json:"pages"`
}

//go:embed locales-import.php
var localeImporter []byte

//go:embed locales-view.php
var localeView []byte

// The theme shows each imported page in its own language and reading direction,
// which WordPress would otherwise take from the site's language.
//
//go:embed locales-page.php
var localePage []byte

func hasLocales(d *design.Document) bool { return d.Site != nil && len(d.Site.Locales) > 0 }

func newLocalePlan(src ports.Source) *portableLocalePlan {
	if !hasLocales(src.Design) {
		return nil
	}
	p := &portableLocalePlan{
		Version: 1, Languages: []string{strings.ToLower(src.Design.DefaultContentLanguage())},
	}
	for _, l := range src.Design.Site.Locales {
		p.Languages = append(p.Languages, strings.ToLower(l.Tag))
	}
	return p
}

func localeIdentity(src ports.Source, pageID string) string {
	// Direct compiler users may not have an application ProjectID.
	// The normal export always scopes identities to the project UUID.
	project := src.ProjectID
	if project == "" {
		project = src.Slug
	}
	digest := sha256.Sum256([]byte(project + "\x00" + pageID))
	return fmt.Sprintf("%x", digest[:])
}

// pageVersion is what the theme knows about the language of a page.
type pageVersion struct {
	Tag       string `json:"tag"`
	Name      string `json:"name"`
	Direction string `json:"direction"`
	Group     string `json:"group"`          // shared by the versions of one page
	Home      bool   `json:"home,omitempty"` // shown in the home page's layout
}

func versionOf(src ports.Source, page design.Page) pageVersion {
	d := src.Design
	root := page.ID
	if page.TranslationOf != "" {
		root = page.TranslationOf
	}
	v := pageVersion{Tag: d.PageLanguage(page), Direction: d.PageDirection(page), Group: localeIdentity(src, root)}
	if v.Direction == "" {
		v.Direction = "ltr"
	}
	v.Name = d.LanguageName(v.Tag)
	// A translated home page has the home page's layout, as in Static HTML.
	primary, ok := d.Page(page.TranslationOf)
	v.Home = ok && primary.Home && page.Template == ""
	return v
}

func (p *portableLocalePlan) add(src ports.Source, item *wxrItem, page design.Page) {
	version := versionOf(src, page)
	identity := localeIdentity(src, page.ID)
	// GUIDs identify content independently of a WordPress site's rewritten
	// link URLs. If the importer reused a page by title+date alone, its GUID
	// will be different and the handoff will not edit it.
	item.GUID = portableOrigin + "/records/localized-page/" + identity
	item.Meta = append(item.Meta, wxrMeta{Key: localeMeta, Value: wxrText{identity}},
		wxrMeta{Key: pageLanguageMeta, Value: wxrText{version.Tag}},
		wxrMeta{Key: pageDirectionMeta, Value: wxrText{version.Direction}},
		wxrMeta{Key: pageLabelMeta, Value: wxrText{version.Name}},
		wxrMeta{Key: pageGroupMeta, Value: wxrText{version.Group}})
	if version.Home {
		item.Meta = append(item.Meta, wxrMeta{Key: pageHomeMeta, Value: wxrText{"1"}})
	}
	p.Pages = append(p.Pages, portableLocalePage{
		Identity: identity, Language: strings.ToLower(version.Tag),
		Group: version.Group, Title: page.Title,
	})
}

func (p *portableLocalePlan) write(root string, files map[string][]byte) error {
	data, err := json.MarshalIndent(p, "", "  ")
	if err != nil {
		return err
	}
	files[path.Join(root, "page-languages.json")] = append(data, '\n')
	files[path.Join(root, "assign-page-languages.php")] = localeImporter
	return nil
}

func (w *blockWriter) languageSwitcher(n design.Node) {
	label := strings.TrimSpace(n.Prop("label"))
	shortcode := "[studiora_language_switcher"
	if label != "" {
		shortcode += ` label="` + base64.StdEncoding.EncodeToString([]byte(label)) + `"`
	}
	if n.Prop("languageNames") == "code" {
		shortcode += ` names="code"`
	}
	if class := stylecss.Class(n); class != "" {
		shortcode += ` class="` + class + `"`
	}
	w.open("shortcode", nil)
	w.raw(shortcode + "]")
	w.close("shortcode")
}

const portableLocaleInstructions = `
## Optional: publish the authored languages with Polylang

The content import above creates ordinary editable WordPress pages, and the
exported theme shows each in its own language and reading direction, and a
translated home page in the layout of the home page. The language switcher
links the versions of a page. Use the language handoff below if you want
native multilingual URLs. Back up an existing site and try this on staging.

1. Configure Polylang on the destination with its normal setup. Use the
   exact language URL codes in page-languages.json. Preserve your current
   publication, default language and permalink settings unless you
   deliberately intend to change them.
2. In a terminal for the destination site, preview the imported pages:
   wp --user=ADMIN eval-file assign-page-languages.php page-languages.json
3. After reviewing the page IDs, languages and publication states, run the
   same command and append the word apply. A conflicting existing
   page or translation stops the preflight. Applying does not publish
   drafts or change the site's home, menus or reading settings.
4. Review and assign the primary homepage and native navigation in
   WordPress. Confirm local links and the switcher on each live language.

WordPress and Polylang choose the actual URLs. Static HTML paths are not
copied to WordPress. If the installer does not preserve the import identity
or pages are already set to a different language, review and link those
pages in the WordPress editor instead of bypassing the safety checks.
`
