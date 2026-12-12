// Package desktop is the Wails-facing API of the desktop app. Its exported
// methods become TypeScript bindings (frontend/bindings). It translates
// between UI DTOs and the application layer and owns no rules.
//
// One frontend serves two kinds of window: the launcher (projects) and a
// Studio window per project (design, canvas, export, live site).
package desktop

import (
	"context"
	"errors"
	"net/url"
	"strings"

	"studiora/internal/application/projects"
	"studiora/internal/application/studio"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

// Windows opens Studio windows and external pages. The Wails implementation
// lives in bootstrap so this package stays testable without a GUI.
type Windows interface {
	// OpenStudio shows Studio for a project, focusing an existing window
	// instead of opening a second copy of the same project.
	OpenStudio(projectID, title, url string)
	// OpenBrowser opens a URL in the user's browser.
	OpenBrowser(url string) error
}

// Dialogs asks the user for folders.
type Dialogs interface {
	ChooseFolder(title string) (string, error)
}

// API is bound to the frontend as a Wails service.
type API struct {
	Projects *projects.Service
	Studio   *studio.Service
	Windows  Windows
	Dialogs  Dialogs
	// Browser is true when the app is served to a web browser (Wails server
	// mode) instead of running in native windows.
	Browser bool
}

// ShellInfo tells the frontend what kind of shell it runs in, so it offers
// only what that shell can do.
type ShellInfo struct {
	// Browser: no native windows or folder dialogs. Folders are typed as
	// paths and Studio opens in a browser tab.
	Browser bool `json:"browser"`
}

// Shell describes the shell the frontend runs in.
func (a *API) Shell() ShellInfo { return ShellInfo{Browser: a.Browser} }

// ---- Launcher -----------------------------------------------------------------

// NewProjectPreview is shown live in the wizard.
type NewProjectPreview struct {
	Slug string `json:"slug"`
	Dir  string `json:"dir"`
}

// KindOption is one answer to "What are you building?".
type KindOption struct {
	ID          project.Kind `json:"id"`
	Name        string       `json:"name"`
	Description string       `json:"description"`
	// Portable says whether the result can be exported to other CMSs.
	Portable bool `json:"portable"`
}

// Kinds lists the project kinds in wizard order.
func (a *API) Kinds() []KindOption {
	return []KindOption{
		{ID: project.KindSite, Name: "Website", Portable: true,
			Description: "Design the look and build the pages and menus. Export the theme, and later the content, to any supported CMS."},
		{ID: project.KindTheme, Name: "Theme only", Portable: true,
			Description: "Design a reusable theme. Build it once, export it for any supported CMS."},
		{ID: project.KindPlugin, Name: "Plugin only", Portable: false,
			Description: "Write an extension in code for one CMS. Plugins cannot be converted between CMSs."},
	}
}

// Targets lists every CMS target, available and planned.
func (a *API) Targets() []ports.TargetInfo { return a.Projects.TargetList() }

func (a *API) Starters() []ports.StarterInfo { return a.Projects.StarterList() }

func (a *API) Recent(ctx context.Context) ([]ports.RecentEntry, error) {
	list, err := a.Projects.Recent(ctx)
	if list == nil {
		list = []ports.RecentEntry{}
	}
	return list, err
}

func (a *API) Forget(ctx context.Context, dir string) error { return a.Projects.Forget(ctx, dir) }

func (a *API) Preview(req projects.CreateRequest) NewProjectPreview {
	slug, dir := a.Projects.Preview(req)
	return NewProjectPreview{Slug: slug, Dir: dir}
}

// ChooseFolder returns "" when the user cancels.
func (a *API) ChooseFolder(title string) (string, error) { return a.Dialogs.ChooseFolder(title) }

func (a *API) Create(ctx context.Context, req projects.CreateRequest) (projects.Summary, error) {
	return a.Projects.Create(ctx, req)
}

// OpenProject checks a folder is a project and records it as recent.
func (a *API) OpenProject(ctx context.Context, dir string) (projects.Summary, error) {
	return a.Projects.Open(ctx, dir)
}

// OpenStudio opens a project in its own Studio window. In the browser shell
// it only checks the project: the frontend opens Studio in a tab.
func (a *API) OpenStudio(ctx context.Context, dir string) (projects.Summary, error) {
	sum, err := a.Projects.Open(ctx, dir)
	if err != nil || a.Browser {
		return sum, err
	}
	a.Windows.OpenStudio(sum.Manifest.ID, sum.Manifest.Name+" — Studiora", StudioURL(dir))
	return sum, nil
}

// StudioURL is the frontend route of a project's Studio window.
func StudioURL(dir string) string { return "/?studio=" + url.QueryEscape(dir) }

// ---- Studio window -------------------------------------------------------------

// LoadWorkspace opens a project for editing.
func (a *API) LoadWorkspace(ctx context.Context, dir string) (studio.Workspace, error) {
	return a.Studio.Load(ctx, dir)
}

// SaveOutcome is a save's result in a shape the editor can act on:
// validation issues point at nodes, a conflict asks for a reload.
type SaveOutcome struct {
	Saved     bool             `json:"saved"`
	Design    *design.Document `json:"design,omitempty"`
	Issues    []design.Issue   `json:"issues"`
	Conflict  bool             `json:"conflict"`
	LiveError string           `json:"liveError,omitempty"`
}

func (a *API) SaveDesign(ctx context.Context, dir string, doc design.Document) (SaveOutcome, error) {
	res, err := a.Studio.SaveDesign(ctx, dir, doc)
	var verr *design.ValidationError
	switch {
	case errors.As(err, &verr):
		return SaveOutcome{Issues: verr.Issues}, nil
	case errors.Is(err, ports.ErrConflict):
		return SaveOutcome{Conflict: true, Issues: []design.Issue{}}, nil
	case err != nil:
		return SaveOutcome{}, err
	}
	return SaveOutcome{Saved: true, Design: &res.Design, Issues: []design.Issue{}, LiveError: res.LiveError}, nil
}

func (a *API) Compatibility(ctx context.Context, dir, target string) ([]design.Issue, error) {
	return a.Studio.Compatibility(ctx, dir, target)
}

func (a *API) ExportAs(ctx context.Context, dir, target string) (studio.ExportResult, error) {
	return a.Studio.ExportAs(ctx, dir, target)
}

// LiveCheck tells Studio whether the live site can run on this machine.
type LiveCheck struct {
	OK      bool   `json:"ok"`
	Message string `json:"message"`
}

func (a *API) CheckLive(ctx context.Context, dir string) LiveCheck {
	if err := a.Studio.CheckLive(ctx, dir); err != nil {
		return LiveCheck{Message: err.Error()}
	}
	return LiveCheck{OK: true}
}

func (a *API) StartLive(ctx context.Context, dir string) (ports.Site, error) {
	return a.Studio.StartLive(ctx, dir)
}

func (a *API) StopLive(ctx context.Context, dir string) error { return a.Studio.StopLive(ctx, dir) }

func (a *API) LiveStatus(ctx context.Context, dir string) (ports.Site, error) {
	return a.Studio.LiveStatus(ctx, dir)
}

// OpenLive opens a running local site in the browser. Only loopback URLs
// are allowed: this is not a general "open any link" call.
func (a *API) OpenLive(rawURL string) error {
	u, err := url.Parse(rawURL)
	if err != nil || u.Scheme != "http" || (u.Hostname() != "127.0.0.1" && u.Hostname() != "localhost") {
		return errors.New("only local sites can be opened")
	}
	return a.Windows.OpenBrowser(u.String())
}

// StudioClosed stops a project's live site when its window closes, so no
// CMS outlives the window that started it.
func (a *API) StudioClosed(ctx context.Context, projectID string) {
	if dir, ok := a.Studio.Dir(projectID); ok {
		_ = a.Studio.StopLive(ctx, dir)
	}
}

// PreviewPrefix is the URL path the canvas loads from.
const PreviewPrefix = "/preview/"

// PreviewURL is where a project's canvas page lives.
func PreviewURL(projectID, page string) string {
	return PreviewPrefix + url.PathEscape(projectID) + "/" + strings.TrimPrefix(page, "/")
}
