// Package regionprobe supplies the S5 page and browser assertions for both
// fidelity and static export verification.
package regionprobe

import (
	"bytes"
	"context"
	_ "embed"
	"fmt"

	"studiora/internal/application/studio"
	"studiora/internal/domain/design"
)

// Browser is the shared CommonJS region and site-settings oracle.
//
//go:embed oracle.cjs
var Browser []byte

// Reuse the original 16×16, 250ms VP9 fixture from the S3 verification branch.
//
//go:embed studiora-s3.webm
var clip []byte

// VideoBytes returns a copy of the tiny local video for the stock gate.
func VideoBytes() []byte { return bytes.Clone(clip) }

const PageID = "fidelity-s5"

const (
	headerID  = PageID + "-header"
	sidebarID = PageID + "-sidebar"
	heroText  = "S5 layered hero"
	asideText = "S5 sidebar column"

	// Starting with a generated custom property lets the browser prove an
	// equal-specificity override in addition to inspecting stylesheet order.
	probeCSS = `:root { --color-s5-override: #654321; --studiora-s5-css: applied; }`
	probeJS  = `document.documentElement.dataset.studioraS5 = "ran";`

	iconSVG = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><rect width="16" height="16" fill="#16324f"/><circle cx="8" cy="8" r="4" fill="#fff"/></svg>`
	heroSVG = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><rect width="24" height="24" fill="#fff"/><path fill="#dbe9f7" d="M0 24L24 0V24Z"/></svg>`
)

type Probe struct {
	Icon       string `json:"icon"`
	Background string `json:"background"`
	Video      string `json:"video"`
	HeroText   string `json:"heroText"`
	AsideText  string `json:"asideText"`
	HeaderPath string `json:"headerPath"`
	AsidePath  string `json:"asidePath"`
	HeroPath   string `json:"heroPath"`
	VideoPath  string `json:"videoPath"`
}

// Add uploads the small local assets through Studio and adds a published
// page with its own regions. Its caller saves the resulting design.
func Add(ctx context.Context, ss *studio.Service, dir string, doc *design.Document) (*Probe, error) {
	probe := &Probe{
		HeroText: heroText, AsideText: asideText,
		HeaderPath: "part:" + headerID, AsidePath: "part:" + sidebarID,
		HeroPath: "page:" + PageID + "/0", VideoPath: "page:" + PageID + "/0",
	}
	for _, asset := range []struct {
		name string
		data []byte
		path *string
	}{
		{"s5-icon.svg", []byte(iconSVG), &probe.Icon},
		{"s5-hero.svg", []byte(heroSVG), &probe.Background},
		{"s5-background.webm", VideoBytes(), &probe.Video},
	} {
		saved, err := ss.AddAsset(ctx, dir, asset.name, asset.data)
		if err != nil {
			return nil, fmt.Errorf("add S5 asset %s: %w", asset.name, err)
		}
		*asset.path = "assets/" + saved.Name
	}

	doc.Site = &design.Site{
		Language: "fr-CA", Direction: "ltr", Icon: probe.Icon, CustomCSS: probeCSS, CustomJS: probeJS,
	}
	doc.Tokens.Colors = append(doc.Tokens.Colors, design.Color{
		Slug: "s5-override", Name: "S5 stylesheet cascade", Value: "#123456",
	})

	doc.Parts = append(doc.Parts,
		design.Part{ID: headerID, Name: "S5 overlay header", Area: design.AreaHeader, Overlay: true,
			Nodes: []design.Node{{
				Type: design.NodeGroup, Props: map[string]string{"layout": "constrained", "padding": "0.5rem 1rem"},
				Children: []design.Node{{Type: design.NodeSiteTitle}},
			}}},
		design.Part{ID: sidebarID, Name: "S5 tall sidebar", Area: design.AreaSidebar,
			Nodes: []design.Node{{
				Type:  design.NodeHeading,
				Props: map[string]string{"level": "2", "text": asideText},
			}}},
	)
	doc.Templates = append(doc.Templates, design.Template{
		ID: PageID, Name: "S5 regions page",
		Sidebar: &design.TemplateSidebar{Part: sidebarID, Side: "right", Width: "12rem", Height: "full"},
		Nodes: []design.Node{
			{Type: design.NodePart, Props: map[string]string{"ref": headerID}},
			{Type: design.NodeGroup, Props: map[string]string{"tag": "main", "layout": "constrained"},
				Children: []design.Node{{Type: design.NodeContent}}},
			{Type: design.NodePart, Props: map[string]string{"ref": "footer"}},
		},
	})
	doc.Pages = append(doc.Pages, design.Page{
		ID: PageID, Slug: PageID, Title: "S5 regions", Status: design.PagePublished, Template: PageID,
		Nodes: []design.Node{
			{Type: design.NodeGroup,
				Props: map[string]string{
					"tag": "section", "padding": "6rem 1rem 1rem", "minHeight": "15rem",
					"backgroundImage": probe.Background, "backgroundAttachment": "fixed",
					"gradientFrom": "base", "gradientTo": "accent", "gradientAngle": "135",
					"gradientAngle@tablet": "45", "gradientAngle@desktop": "225",
					"texture": "dots", "textureTone": "light", "background": "base", "backgroundVideo": probe.Video,
				},
				Children: []design.Node{{Type: design.NodeHeading,
					Props: map[string]string{"level": "1", "text": heroText}}}},
		},
	})
	return probe, nil
}
