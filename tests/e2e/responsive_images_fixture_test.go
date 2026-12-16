//go:build e2e

package e2e

import (
	"bytes"
	"fmt"
	"image"
	"image/color"
	"image/jpeg"
	"net/http"
	"sync"

	"studiora/internal/application/projects"
	"studiora/internal/application/studio"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/presentation/desktop"
)

const responsivePhotosURL = "/__e2e__/responsive-photos/"

// Prepare a real static export on demand so only the responsive browser
// scenario pays for generating and publishing these ten camera-size files.
func responsivePhotos(parent string, api *desktop.API) http.HandlerFunc {
	var once sync.Once
	var serve http.Handler
	var fixtureErr error
	return func(w http.ResponseWriter, r *http.Request) {
		once.Do(func() {
			root, err := exportResponsivePhotos(r, parent, api)
			fixtureErr = err
			if err == nil {
				serve = http.StripPrefix(responsivePhotosURL, http.FileServer(http.Dir(root)))
			}
		})
		if fixtureErr != nil {
			http.Error(w, fixtureErr.Error(), http.StatusInternalServerError)
			return
		}
		serve.ServeHTTP(w, r)
	}
}

func exportResponsivePhotos(r *http.Request, parent string, api *desktop.API) (string, error) {
	ctx := r.Context()
	proj, err := api.Create(ctx, projects.CreateRequest{Name: "Responsive Coast", ParentDir: parent,
		Kind: project.KindSite, Target: "html", StarterID: "simple"})
	if err != nil {
		return "", err
	}
	ws, err := api.LoadWorkspace(ctx, proj.Dir)
	if err != nil || ws.Design == nil {
		return "", fmt.Errorf("load responsive fixture: %v", err)
	}
	doc := *ws.Design
	for i := range doc.Pages {
		if doc.Pages[i].Home {
			doc.Pages[i].Nodes = nil
		}
	}
	for i := range 10 {
		picture := image.NewRGBA(image.Rect(0, 0, 1920, 1200))
		for y := range 1200 {
			for x := range 1920 {
				detail := (x/5*y/11 + i*17) % 40
				picture.SetRGBA(x, y, color.RGBA{R: uint8(40 + x/12 + detail),
					G: uint8(35 + y/9 + detail), B: uint8(80 + i*6 + detail), A: 255})
			}
		}
		var raw bytes.Buffer
		if err := jpeg.Encode(&raw, picture, &jpeg.Options{Quality: 92}); err != nil {
			return "", err
		}
		name := fmt.Sprintf("coast-%02d.jpg", i)
		if _, err := api.AddAsset(ctx, proj.Dir, name, raw.Bytes()); err != nil {
			return "", err
		}
		for j := range doc.Pages {
			if doc.Pages[j].Home {
				doc.Pages[j].Nodes = append(doc.Pages[j].Nodes, design.Node{Type: design.NodeGroup,
					Children: []design.Node{{Type: design.NodeImage, Props: map[string]string{
						"src": "assets/" + name, "alt": fmt.Sprintf("Coastal study %d", i+1),
					}}}})
			}
		}
	}
	saved, err := api.SaveDesign(ctx, proj.Dir, doc)
	if err != nil || !saved.Saved {
		return "", fmt.Errorf("save responsive fixture: %v, %v", saved.Issues, err)
	}
	result, err := api.Studio.ExportTo(ctx, proj.Dir, "html", studio.ExportOptions{Folder: true})
	if err != nil || len(result.Artifacts) != 1 {
		return "", fmt.Errorf("export responsive fixture: %+v, %v", result, err)
	}
	return result.Artifacts[0].Path, nil
}
