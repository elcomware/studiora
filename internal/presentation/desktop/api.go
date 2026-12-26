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

	"studiora/internal/application/activation"
	"studiora/internal/application/projects"
	"studiora/internal/application/studio"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

// Windows opens external pages. Studio itself is never a second window: it
// replaces the project list in the app's one window (ADR 0010). The Wails
// implementation lives in bootstrap so this package stays testable.
type Windows interface {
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
	// Activation puts paid add-ons in use.
	Activation *activation.Service
	// Panels are the screens add-ons bring; nil when there are none.
	Panels ports.AddOnPanels
	// Browser is true when the app is served to a web browser (Wails server
	// mode) instead of running in native windows.
	Browser      bool
	NativeWriter bool
	// WindowBar is true when the window has no system title bar, so the
	// frontend draws one with the window buttons.
	WindowBar bool
	// Installed only by the native host.
	ArmClose    func()
	AnswerClose func(token int, leave bool)
}

// ShellInfo tells the frontend what kind of shell it runs in, so it offers
// only what that shell can do.
type ShellInfo struct {
	// Browser: no native folder dialog, so folders are typed as paths.
	Browser      bool `json:"browser"`
	NativeWriter bool `json:"nativeWriter"`
	// WindowBar: the frontend draws the window's title bar and its buttons.
	WindowBar bool `json:"windowBar"`
}

// Shell describes the shell the frontend runs in.
func (a *API) Shell() ShellInfo {
	return ShellInfo{Browser: a.Browser, NativeWriter: a.NativeWriter && !a.Browser, WindowBar: a.WindowBar && !a.Browser}
}

// NativeCloseReady arms the native close guard after the UI subscribes.
func (a *API) NativeCloseReady() {
	if a.ArmClose != nil {
		a.ArmClose()
	}
}

// CompleteNativeClose answers one native window close request.
func (a *API) CompleteNativeClose(token int, leave bool) {
	if a.AnswerClose != nil {
		a.AnswerClose(token, leave)
	}
}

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

// ProjectCover renders a project's saved home page for the launcher.
func (a *API) ProjectCover(ctx context.Context, dir string) (studio.ProjectCover, error) {
	return a.Studio.Cover(ctx, dir)
}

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

// OpenStudio checks a folder is a project and records it as recent before
// the frontend switches its one window to Studio.
func (a *API) OpenStudio(ctx context.Context, dir string) (projects.Summary, error) {
	return a.Projects.Open(ctx, dir)
}

// ---- Studio ---------------------------------------------------------------------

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
	return saveOutcome(a.Studio.SaveDesign(ctx, dir, doc))
}

func saveOutcome(res studio.SaveResult, err error) (SaveOutcome, error) {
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

// Assets lists the project's images (design/assets).
func (a *API) Assets(ctx context.Context, dir string) ([]studio.Asset, error) {
	return a.Studio.Assets(ctx, dir)
}

// AddAsset stores an uploaded image; data arrives base64 encoded, as JSON
// carries bytes. It returns the stored name, which may differ from name.
func (a *API) AddAsset(ctx context.Context, dir, name string, data []byte) (studio.Asset, error) {
	return a.Studio.AddAsset(ctx, dir, name, data)
}

// DownloadFiles lists stored candidates, separate from the ordinary asset library.
func (a *API) DownloadFiles(ctx context.Context, dir string) ([]studio.DownloadFile, error) {
	return a.Studio.DownloadFiles(ctx, dir)
}

// AddDownloadFile stores a validated private file without selecting it for publication.
func (a *API) AddDownloadFile(ctx context.Context, dir, name string, data []byte) (studio.DownloadFile, error) {
	return a.Studio.AddDownloadFile(ctx, dir, name, data)
}

// RemoveAsset deletes an image the design no longer uses.
func (a *API) RemoveAsset(ctx context.Context, dir, name string) error {
	return a.Studio.RemoveAsset(ctx, dir, name)
}

func (a *API) ExportAs(ctx context.Context, dir, target string) (studio.ExportResult, error) {
	return a.Studio.ExportAs(ctx, dir, target)
}

// ExportTo exports as a zip or a folder into a chosen folder ("" for the
// project's exports/ folder). It never replaces anything outside exports/.
func (a *API) ExportTo(ctx context.Context, dir, target string, opt studio.ExportOptions) (studio.ExportResult, error) {
	return a.Studio.ExportTo(ctx, dir, target, opt)
}

// OpenExportFolder is native only and accepts a verified recent export.
func (a *API) OpenExportFolder(dir, folder string) error {
	if a.Browser {
		return errors.New("use the export folder path on the server")
	}
	opener, ok := a.Windows.(interface{ OpenFolder(string) error })
	if !ok {
		return errors.New("opening the export folder is unavailable")
	}
	path, err := a.Studio.KnownExportFolder(dir, folder)
	if err != nil {
		return err
	}
	return opener.OpenFolder(path)
}

// Versions lists the named design versions kept in .studiora/history, newest first.
func (a *API) Versions(ctx context.Context, dir string) ([]studio.Version, error) {
	return a.Studio.Versions(ctx, dir)
}

// SaveVersion keeps the saved design under a name the user chose.
func (a *API) SaveVersion(ctx context.Context, dir, name string) (studio.Version, error) {
	return a.Studio.SaveVersion(ctx, dir, name)
}

// KeepDraft records an unsaved Studio draft without touching the saved design.
func (a *API) KeepDraft(ctx context.Context, dir, name string, doc design.Document) (studio.Version, error) {
	return a.Studio.KeepDraft(ctx, dir, name, doc)
}

// KeepInterruptedDraft stores the native shutdown fallback in private history.
func (a *API) KeepInterruptedDraft(ctx context.Context, dir, name string, doc design.Document) (studio.Version, error) {
	return a.Studio.KeepInterruptedDraft(ctx, dir, name, doc)
}

// LatestInterruptedDraft checks for distinct native recovery without opening it.
func (a *API) LatestInterruptedDraft(ctx context.Context, dir string) (*studio.Version, error) {
	return a.Studio.LatestInterruptedDraft(ctx, dir)
}

// SaveRecoveryElsewhere opens a native folder picker and writes a separate
// portable design snapshot. Cancellation returns an empty path.
func (a *API) SaveRecoveryElsewhere(title string, doc design.Document) (string, error) {
	if err := doc.CheckReadableSchema(); err != nil {
		return "", err
	}
	doc = doc.ForWrite()
	dir, err := a.Dialogs.ChooseFolder(title)
	if err != nil || dir == "" {
		return "", err
	}
	return writeRecoveryCopy(dir, doc)
}

// ReadVersion opens a kept version for inspection, not for publication.
func (a *API) ReadVersion(ctx context.Context, dir, id string) (design.Document, error) {
	return a.Studio.ReadVersion(ctx, dir, id)
}

// RestoreVersion makes a kept version the current design. The design it
// replaces is kept first, so a restore can itself be undone.
func (a *API) RestoreVersion(ctx context.Context, dir, id string) (design.Document, error) {
	res, err := a.Studio.RestoreVersion(ctx, dir, id)
	return res.Design, err
}

// CompareVersion lists what changed from a kept version to the saved design.
func (a *API) CompareVersion(ctx context.Context, dir, id string) ([]design.Change, error) {
	return a.Studio.CompareVersion(ctx, dir, id)
}

// DeleteVersion removes one kept version.
func (a *API) DeleteVersion(ctx context.Context, dir, id string) error {
	return a.Studio.DeleteVersion(ctx, dir, id)
}

// LibraryItems lists the sections saved for every project, newest first.
func (a *API) LibraryItems(ctx context.Context) ([]studio.LibraryItem, error) {
	return a.Studio.LibraryItems(ctx)
}

// OrdinaryLibrarySections lists the read-only inventory for a section gap.
func (a *API) OrdinaryLibrarySections(ctx context.Context) ([]studio.LibraryItem, error) {
	return a.Studio.OrdinaryLibrarySections(ctx)
}

// CommitLibrarySectionAtGap saves a library section at the requested revision and gap.
func (a *API) CommitLibrarySectionAtGap(ctx context.Context, dir, id, pageID string, index, revision int) (SaveOutcome, error) {
	return saveOutcome(a.Studio.CommitLibrarySectionAtGap(ctx, dir, id, pageID, index, revision))
}

// SaveToLibrary keeps an element of the project, with its files, in the library.
func (a *API) SaveToLibrary(ctx context.Context, dir, name string, node design.Node) (studio.LibraryItem, error) {
	return a.Studio.SaveToLibrary(ctx, dir, name, node)
}

// InsertFromLibrary copies a saved section's files into the project and
// returns the element to insert.
func (a *API) InsertFromLibrary(ctx context.Context, dir, id string) (design.Node, error) {
	return a.Studio.InsertFromLibrary(ctx, dir, id)
}

// RemoveFromLibrary deletes a saved section.
func (a *API) RemoveFromLibrary(ctx context.Context, id string) error {
	return a.Studio.RemoveFromLibrary(ctx, id)
}

// LiveCheck tells Studio whether the live site can run, or whether it may
// need a download. Problem details are diagnostics, not user-facing copy.
type LiveCheck struct {
	OK          bool                   `json:"ok"`
	Message     string                 `json:"message,omitempty"`
	Problem     *LiveCheckProblem      `json:"problem,omitempty"`
	Preparation *ports.LivePreparation `json:"preparation,omitempty"`
}

type LiveCheckProblem struct {
	Code    string   `json:"code"`
	Details string   `json:"details"`
	Tools   []string `json:"tools,omitempty"`
}

func (a *API) CheckLive(ctx context.Context, dir string) LiveCheck {
	preparation, err := a.Studio.PrepareLive(ctx, dir)
	if err != nil {
		response := &LiveCheckProblem{Code: "preview-unavailable", Details: err.Error()}
		var problem *ports.LiveProblem
		if errors.As(err, &problem) {
			response.Code = problem.Code
			response.Tools = problem.Tools
		}
		return LiveCheck{Message: response.Details, Problem: response}
	}
	out := LiveCheck{OK: true}
	if preparation.Kind != "" {
		out.Preparation = &preparation
	}
	return out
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

// PreviewPrefix is the URL path the canvas loads from.
const PreviewPrefix = "/preview/"

// PreviewURL is where a project's canvas page lives.
func PreviewURL(projectID, page string) string {
	return PreviewPrefix + url.PathEscape(projectID) + "/" + strings.TrimPrefix(page, "/")
}
