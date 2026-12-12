package bootstrap

import (
	"context"
	"io/fs"
	"sync"

	"github.com/wailsapp/wails/v3/pkg/application"
	"github.com/wailsapp/wails/v3/pkg/events"
)

// Run builds the app and blocks until it quits.
func Run(assets fs.FS) error {
	paths, err := DefaultPaths()
	if err != nil {
		return err
	}
	ui := &wailsUI{}
	svc, err := Build(paths, ui, ui)
	if err != nil {
		return err
	}
	ui.onStudioClosed = func(projectID string) {
		svc.API.StudioClosed(context.Background(), projectID)
	}

	app := application.New(application.Options{
		Name:        "Studiora",
		Description: "Visual site, theme and plugin builder for any CMS",
		Services:    []application.Service{application.NewService(svc.API)},
		Assets:      application.AssetOptions{Handler: svc.Handler(application.AssetFileServerFS(assets))},
		Mac:         application.MacOptions{ApplicationShouldTerminateAfterLastWindowClosed: true},
		OnShutdown:  svc.Shutdown,
	})
	ui.app = app

	app.Window.NewWithOptions(application.WebviewWindowOptions{
		Name:             "launcher",
		Title:            "Studiora",
		Width:            1100,
		Height:           720,
		MinWidth:         820,
		MinHeight:        560,
		BackgroundColour: application.NewRGB(250, 250, 249),
		URL:              "/",
	})
	return app.Run()
}

// wailsUI implements desktop.Windows and desktop.Dialogs with Wails.
type wailsUI struct {
	app            *application.App
	onStudioClosed func(projectID string)
	mu             sync.Mutex
	studios        map[string]application.Window
}

// OpenStudio opens one window per project. Opening a project that already
// has a window focuses it: two windows on the same draft would let one
// silently overwrite the other.
func (u *wailsUI) OpenStudio(projectID, title, url string) {
	u.mu.Lock()
	defer u.mu.Unlock()
	if u.studios == nil {
		u.studios = map[string]application.Window{}
	}
	if w, ok := u.studios[projectID]; ok {
		w.Focus()
		return
	}
	w := u.app.Window.NewWithOptions(application.WebviewWindowOptions{
		Name:      "studio-" + projectID,
		Title:     title,
		Width:     1440,
		Height:    900,
		MinWidth:  1024,
		MinHeight: 640,
		URL:       url,
	})
	u.studios[projectID] = w
	w.OnWindowEvent(events.Common.WindowClosing, func(*application.WindowEvent) {
		u.mu.Lock()
		delete(u.studios, projectID)
		u.mu.Unlock()
		if u.onStudioClosed != nil {
			go u.onStudioClosed(projectID)
		}
	})
}

// OpenBrowser opens url in the default browser.
func (u *wailsUI) OpenBrowser(url string) error { return u.app.Browser.OpenURL(url) }

// ChooseFolder shows a directory picker; "" means cancelled.
func (u *wailsUI) ChooseFolder(title string) (string, error) {
	return u.app.Dialog.OpenFile().
		SetTitle(title).
		CanChooseDirectories(true).
		CanChooseFiles(false).
		CanCreateDirectories(true).
		PromptForSingleSelection()
}
