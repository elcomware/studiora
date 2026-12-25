package design

import (
	"fmt"
	"strings"
)

// MenuPanel is the optional content of an open Mega panel beside its links.
// Every link in it needs no address of its own: the overview link opens the
// item's destination, and so does the caption unless it names another one.
type MenuPanel struct {
	Title       string `json:"title,omitempty"` // empty uses the item's label
	Intro       string `json:"intro,omitempty"`
	Link        string `json:"link,omitempty"`    // label of the overview link
	Caption     string `json:"caption,omitempty"` // under the panel image
	CaptionPage string `json:"captionPage,omitempty"`
	CaptionURL  string `json:"captionUrl,omitempty"`
}

// MenuGroup is a column of links in a Mega panel.
type MenuGroup struct {
	Title string // empty for links before the first named group
	Items []MenuItem
}

const (
	maxMenuTitle = 80
	maxMenuText  = 240
)

// HasIntro reports a panel with an introduction column.
func (p *MenuPanel) HasIntro() bool {
	return p != nil && (p.Title != "" || p.Intro != "" || p.Link != "")
}

// PanelGroups splits an item's links at each link that starts a named group.
func (it MenuItem) PanelGroups() []MenuGroup {
	var out []MenuGroup
	for _, child := range it.Items {
		if child.GroupTitle != "" || len(out) == 0 {
			out = append(out, MenuGroup{Title: child.GroupTitle})
		}
		last := &out[len(out)-1]
		last.Items = append(last.Items, child)
	}
	return out
}

// PanelSections reports a Mega panel laid out in columns: an introduction,
// groups or a captioned image. Other panels stay a plain grid of links.
func (it MenuItem) PanelSections() bool {
	if len(it.Items) == 0 {
		return false
	}
	if it.Panel.HasIntro() || it.Panel != nil && it.Panel.Caption != "" && it.PanelImage != "" {
		return true
	}
	for _, child := range it.Items {
		if child.GroupTitle != "" {
			return true
		}
	}
	return false
}

// CaptionTarget is where the image caption leads, as a page or a URL.
func (it MenuItem) CaptionTarget() MenuItem {
	if it.Panel != nil && (it.Panel.CaptionPage != "" || it.Panel.CaptionURL != "") {
		return MenuItem{Label: it.Panel.Caption, Page: it.Panel.CaptionPage, URL: it.Panel.CaptionURL}
	}
	return MenuItem{Label: it.Panel.Caption, Page: it.Page, Anchor: it.Anchor, URL: it.URL}
}

func (it MenuItem) usesPanelControls() bool {
	return it.Description != "" || it.GroupTitle != "" || it.Panel != nil || newIcon(it.Icon)
}

func anyMenuItem(items []MenuItem, match func(MenuItem) bool) bool {
	for _, it := range items {
		if match(it) || anyMenuItem(it.Items, match) {
			return true
		}
	}
	return false
}

// navigationUsesAuthoringControls reports menu content and page ownership that
// only schema 28 understands.
func (d Document) navigationUsesAuthoringControls() bool {
	if d.anyMenuItem(MenuItem.usesPanelControls) {
		return true
	}
	for _, p := range d.Pages {
		if p.BelongsTo != "" {
			return true
		}
	}
	return false
}

func (v *validator) menuItemPanel(path string, it MenuItem) {
	if v.doc.Schema < AuthoringControlsSchemaVersion && it.usesPanelControls() {
		v.add(path, "menu panel content requires schema %d", AuthoringControlsSchemaVersion)
	}
	text := func(field, value string, limit int) {
		if len([]rune(value)) > limit {
			v.add(path+"/"+field, "use at most %d characters", limit)
		}
		if strings.ContainsAny(value, "<>") {
			v.add(path+"/"+field, "use plain text without < or >")
		}
	}
	text("description", it.Description, maxMenuText)
	text("groupTitle", it.GroupTitle, maxMenuTitle)
	if p := it.Panel; p != nil {
		text("panel/title", p.Title, maxMenuTitle)
		text("panel/intro", p.Intro, maxMenuText)
		text("panel/link", p.Link, maxMenuTitle)
		text("panel/caption", p.Caption, maxMenuTitle)
		v.link(path+"/panel/caption", p.CaptionPage, p.CaptionURL)
	}
}

// checkBelongsTo keeps a page's menu owner a different, existing page.
func (v *validator) checkBelongsTo(p Page) {
	if p.BelongsTo == "" {
		return
	}
	at := fmt.Sprintf("page:%s", p.ID)
	if v.doc.Schema < AuthoringControlsSchemaVersion {
		v.add(at, "a page's menu item requires schema %d", AuthoringControlsSchemaVersion)
	}
	if _, ok := v.doc.Page(p.BelongsTo); !ok || p.BelongsTo == p.ID {
		v.add(at, "belongsTo must name another page, got %q", p.BelongsTo)
	}
}

func (d Document) anyMenuItem(match func(MenuItem) bool) bool {
	for _, m := range d.Menus {
		if anyMenuItem(m.Items, match) {
			return true
		}
	}
	return false
}

// UsesMenuDescriptions reports text under a menu link or a panel title.
func (d Document) UsesMenuDescriptions() bool {
	return d.anyMenuItem(func(it MenuItem) bool {
		return it.Description != "" || it.Panel != nil && it.Panel.Intro != ""
	})
}

// UsesMenuSections reports any panel laid out in columns.
func (d Document) UsesMenuSections() bool { return d.anyMenuItem(MenuItem.PanelSections) }

// PlacesPanelsUnderHeader reports a menu whose Mega panels hang from the header.
func (d Document) PlacesPanelsUnderHeader() bool {
	return d.anyDesignNode(func(n Node) bool {
		return n.Type == NodeMenu && n.Prop("submenu") == "mega" && n.Prop("panelPlacement") != ""
	}, false)
}

// DimsBehindPanels reports a menu that shades the page behind an open panel.
func (d Document) DimsBehindPanels() bool {
	return d.anyDesignNode(func(n Node) bool { return n.Type == NodeMenu && n.Prop("panelBackdrop") == "dim" }, false)
}
