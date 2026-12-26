// Package ports declares the interfaces the application layer depends on.
// Adapters in internal/adapters implement them; tests use fakes. Nothing in
// this package touches the filesystem, processes, Wails or any CMS.
//
// The central seam is Target: one adapter per CMS (WordPress, static HTML,
// later WooCommerce, Drupal, Joomla). The core never imports a target.
package ports

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"maps"
	"slices"
	"strings"
	"time"

	"studiora/internal/domain/addon"
	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
)

var (
	// ErrNotAvailable marks a capability that is designed but not built yet.
	// The UI shows it as unavailable instead of pretending to work.
	ErrNotAvailable = errors.New("not available in this version")
	// ErrNotAProject means a folder has no studiora.json.
	ErrNotAProject = errors.New("folder is not a Studiora project")
	// ErrFolderNotEmpty protects existing work: projects are only created in
	// a new or empty folder.
	ErrFolderNotEmpty = errors.New("folder already exists and is not empty")
	// ErrParentMissing means the folder a project should be created in does
	// not exist. It is never created on the user's behalf: a mistyped path
	// would otherwise leave a stray folder tree behind.
	ErrParentMissing = errors.New("the chosen location does not exist or is not a folder")
	// ErrConflict means a save was based on an older revision than the one
	// on disk: someone else (another window) saved in between.
	ErrConflict = errors.New("the design changed since you opened it; reload to continue")
	// ErrUnknownTarget means no target is registered under an id.
	ErrUnknownTarget = errors.New("unknown target")
)

// ---- Targets (one adapter per CMS) ------------------------------------------

// TargetStatus says whether a target can be used.
type TargetStatus string

const (
	TargetAvailable TargetStatus = "available"
	TargetPlanned   TargetStatus = "planned"
)

// TargetInfo describes a target to the UI and to the application.
type TargetInfo struct {
	ID          string         `json:"id"`
	Name        string         `json:"name"`
	Description string         `json:"description"`
	Status      TargetStatus   `json:"status"`
	Kinds       []project.Kind `json:"kinds"`
	// Capabilities are the destination features declared by its adapter.
	Capabilities         []Capability `json:"capabilities,omitempty"`
	CapabilityVersionPin string       `json:"-"`
	// Live reports whether the target has a runtime for previewing on the
	// real CMS (WordPress via Playground); the canvas preview always works.
	Live bool `json:"live"`
	// ExportOnly excludes the target from project creation without changing the client target payload.
	ExportOnly bool `json:"-"`
	// Pins are default runtime versions for new projects.
	Pins map[string]string `json:"pins,omitempty"`
	// Milestone names the roadmap milestone that brings a planned target.
	Milestone string `json:"milestone,omitempty"`
}

// Supports reports whether the target can build projects of kind k.
func (t TargetInfo) Supports(k project.Kind) bool {
	for _, x := range t.Kinds {
		if x == k {
			return true
		}
	}
	return false
}

// Source is what a target compiles: a design (site, theme) or extension
// files (plugin), plus identity.
type Source struct {
	ProjectID string // stable identity used by portable content exporters
	Kind      project.Kind
	Name      string
	Slug      string
	Version   string
	Design    *design.Document  // site and theme projects
	Files     map[string][]byte // plugin projects, paths relative to plugin/
	Assets    map[string][]byte // bounded prepared media, or in-memory sources
	// AssetMetadata carries a persisted media inventory without holding bytes.
	AssetMetadata    map[string]MediaInfo
	DownloadMetadata map[string]MediaInfo
	PreparedImages   map[string]export.Image
	// Preview asks for output meant for the Studio canvas: targets that
	// support it mark every node with data-studiora="<scope>/<path>" and
	// include draft pages. Exports never set it.
	Preview bool
	// Live asks for output for the home CMS's live preview: a target may add
	// a content bundle its runtime loads into the running site (pages, so
	// the menu and front page work there). Exports never set it; content
	// export is its own feature.
	Live bool
	// LanguagesInside says that an add-on's plugin shows the other languages
	// of these pages, so the design holds only the original words.
	LanguagesInside bool
	// TargetVersion is the known destination version used for compatibility.
	// It is not the version number of the exported design package.
	TargetVersion string
	// Year is the current year, for copyright lines. The application reads
	// the clock so that Compile stays pure.
	Year int
}

// SiteTitle is the name visitors see. It belongs to the design, so changing
// it never renames the project, its folder or its theme.
func (s Source) SiteTitle() string {
	if s.Design != nil {
		if title := strings.TrimSpace(s.Design.Meta.Name); title != "" {
			return title
		}
	}
	return s.Name
}

// Target compiles a project for one CMS. Compile is pure: no filesystem,
// no network, so it is fast, testable and portable to WebAssembly.
type Target interface {
	Info() TargetInfo
	// Compatibility lists design features this target cannot express, so the
	// user sees what a "save as" would lose before exporting.
	Compatibility(src Source) []design.Issue
	// Compile returns the bundles to export (theme, content, site, plugin).
	Compile(src Source) ([]export.Bundle, error)
}

// PluginTarget is implemented by targets that support plugin projects: it
// turns a starter's files into the project's own (names, namespaces).
type PluginTarget interface {
	Target
	PersonalizePlugin(files map[string][]byte, name, slug string) (map[string][]byte, error)
}

// AddOns are signed packs that extend the app (ADR 0020). A pack that is
// missing, not covered or broken never makes a call fail: the result is what
// the app does without it, plus an issue the user can read.
type AddOns interface {
	// Languages returns the bundles that show the languages of src's pages
	// in a target, asked before it compiles and with the pages still whole.
	// Without any, each page becomes a page for each language.
	Languages(ctx context.Context, target string, src Source) ([]export.Bundle, []design.Issue)
	// Bundles returns what add-ons add to an export or a live preview, after the bundles the
	// target compiled itself.
	Bundles(ctx context.Context, target string, src Source, own []export.Bundle) ([]export.Bundle, []design.Issue)
	// Files returns own, with what the add-ons that settings names by id change
	// in the project's theme or plugin. An add-on that is not here is reported.
	Files(ctx context.Context, target string, src Source, own []export.Bundle, settings map[string]json.RawMessage) ([]export.Bundle, []design.Issue)
}

// AddOnSettings keeps what add-ons need to remember about a project, in the
// project itself.
type AddOnSettings interface {
	// AddOnSettings returns them by the add-on's id.
	AddOnSettings(ctx context.Context, layout project.Layout) (map[string]json.RawMessage, error)
	// SaveAddOnSettings replaces those of one add-on; without data it removes them.
	SaveAddOnSettings(ctx context.Context, layout project.Layout, id string, data json.RawMessage) error
}

// AddOnPanels are the screens and permissions of the packs in use.
type AddOnPanels interface {
	Extras() AddOnExtras
	// PanelFile returns one checked file of a pack's screen.
	PanelFile(id, version, name string) (data []byte, ok bool)
}

// AddOnExtras is what packs add to the Studio itself.
type AddOnExtras struct {
	Panels      []AddOnPanel `json:"panels"`
	Permissions []string     `json:"permissions"`
	// Locked are the add-ons here whose licence is not open now.
	Locked []LockedAddOn `json:"locked"`
}

// LockedAddOn is an add-on that waits for its licence.
type LockedAddOn struct {
	ID   string            `json:"id"`
	Name map[string]string `json:"name"`
}

// AddOnPanel is a screen a pack adds.
type AddOnPanel struct {
	ID      string            `json:"id"`
	Name    map[string]string `json:"name"`
	Version string            `json:"version"`
	Place   string            `json:"place"`
	Styled  bool              `json:"styled"`
	// Targets and Kinds are the projects it is for; empty means all.
	Targets []string       `json:"targets"`
	Kinds   []project.Kind `json:"kinds"`
}

// AddOnStore keeps the packs and the licences on this computer.
type AddOnStore interface {
	// ComputerCode names this computer to the licence service. It is random
	// and made on first use.
	ComputerCode() (string, error)
	// SaveLicence checks a licence file and puts it in use beside the others,
	// or in place of the one with the same id. Its place on a key is kept with
	// it; without one, a place known already stays.
	SaveLicence(data []byte, place *LicencePlace) (addon.Licence, error)
	RemoveLicence(id string) error
	// SavePack checks a pack's signature and puts it in use.
	SavePack(data []byte) (addon.Manifest, error)
	// Place is this computer's place on a licence's key; ok is false for a
	// licence that came as a file.
	Place(licence string) (place LicencePlace, ok bool)
	// LicenceFiles are the valid licences as the service signed them.
	LicenceFiles() [][]byte
	Installed() InstalledAddOns
}

// ErrNoLicence means there is no licence on this computer.
var ErrNoLicence = errors.New("there is no licence on this computer")

// InstalledAddOns is what this computer has.
type InstalledAddOns struct {
	Licences []addon.Licence // the valid ones, by id
	Packs    []addon.Manifest
	Problems []AddOnProblem
	// Showcase is the pack that shows what can be bought, if there is one.
	Showcase *addon.Manifest
}

// AddOnProblem is a pack or licence that cannot be used, and why.
type AddOnProblem struct {
	File string
	Err  error
	// Pack is set when the file is a sound pack that may not run.
	Pack *addon.Manifest
}

// Locked reports whether the pack only waits for its licence.
func (p AddOnProblem) Locked() bool {
	return p.Pack != nil && (errors.Is(p.Err, addon.ErrEnded) || errors.Is(p.Err, addon.ErrCheck))
}

// LicencePlace is one computer's place on a licence key.
type LicencePlace struct {
	Key     string `json:"key"`
	Install string `json:"install"`
}

// OfferedPack is a pack the licence service can send.
type OfferedPack struct {
	ID       string `json:"id"`
	Version  string `json:"version"`
	Released string `json:"released"`
	File     string `json:"file"`
	SHA256   string `json:"sha256"`
}

// LicenceService checks keys with the shop. It fails with a LicenceRefusal
// when it answered no, and with another error when it could not be asked.
type LicenceService interface {
	Activate(ctx context.Context, key, computer string) (install string, licence []byte, err error)
	Refresh(ctx context.Context, place LicencePlace, computer string) (licence []byte, err error)
	Deactivate(ctx context.Context, place LicencePlace, computer string) error
	Packs(ctx context.Context, licence []byte) ([]OfferedPack, error)
	Pack(ctx context.Context, licence []byte, file string) ([]byte, error)
	// Showcase is the pack that shows the starters on sale. Everyone may have
	// it, so these two calls send nothing about this computer or its user.
	Showcase(ctx context.Context) (OfferedPack, error)
	ShowcasePack(ctx context.Context, file string) ([]byte, error)
	// Offer is what the shop sells now, with its own prices and words, and the
	// lower prices that the buyer of these licences gets.
	Offer(ctx context.Context, licences [][]byte) (AddOnOffer, error)
}

// AddOnOffer is what the shop sells.
type AddOnOffer struct {
	// Currency is an ISO 4217 code.
	Currency string `json:"currency"`
	// RefundDays is how long a buyer can ask for the money back, null when the
	// shop names no time.
	RefundDays *int        `json:"refundDays"`
	Plans      []AddOnPlan `json:"plans"`
}

// AddOnPlan is one thing on sale. Its texts come from the shop.
type AddOnPlan struct {
	ID          string  `json:"id"`
	Title       string  `json:"title"`
	Description string  `json:"description"`
	Price       float64 `json:"price"` // for one year
	// Usual is the price without a discount for this buyer, 0 when there is
	// none. FirstYear tells that the next years cost the usual price again.
	Usual     float64 `json:"usual,omitempty"`
	FirstYear bool    `json:"firstYear,omitempty"`
	// Computers is how many may use one key, null without limit.
	Computers *int `json:"computers"`
	// Featured is the plan the shop recommends.
	Featured bool               `json:"featured"`
	Features []AddOnPlanFeature `json:"features"`
	// Products are what the plan unlocks, as packs name them, or "pro" for all.
	Products []string `json:"products"`
	// Pictures are the addresses of pictures of what is in the plan.
	Pictures []string `json:"pictures"`
	// Buy is the page to pay on.
	Buy string `json:"buy"`
}

// AddOnPlanFeature is a line about a plan. Value may be "".
type AddOnPlanFeature struct {
	Title string `json:"title"`
	Value string `json:"value"`
}

// LicenceRefusal is the service's reason for a no, such as "places_full".
type LicenceRefusal string

// LicenceWithdrawn is the only refusal that ends a licence.
const LicenceWithdrawn LicenceRefusal = "withdrawn"

func (r LicenceRefusal) Error() string { return "the licence service refused: " + string(r) }

// Targets is the registry of targets, available and planned.
type Targets interface {
	List() []TargetInfo
	// Get returns an available target; planned or unknown ids fail.
	Get(id string) (Target, error)
	// Runtime returns the target's live runtime, if it has one.
	Runtime(id string) (SiteRuntime, bool)
}

// ---- Live runtimes (a real CMS running locally) -----------------------------

// SiteSpec is what a runtime needs to boot one project.
type SiteSpec struct {
	ProjectID string
	Name      string
	Slug      string
	Kind      project.Kind
	Layout    project.Layout
	// BuildDir holds the compiled bundles for this target, one folder per
	// bundle root, mounted live into the CMS.
	BuildDir string
	Pins     map[string]string
	Port     int // 0 picks a free port
	// Plugins are folders in BuildDir that add-ons added. The CMS gets them
	// beside the project and switches them on at every start.
	Plugins []LivePlugin
}

// LivePlugin is one plugin of an add-on: its folder, and the file that the
// CMS knows it by.
type LivePlugin struct{ Root, Activate string }

// SiteState is the lifecycle of a running site.
type SiteState string

const (
	SiteStopped  SiteState = "stopped"
	SiteStarting SiteState = "starting"
	SiteRunning  SiteState = "running"
	SiteFailed   SiteState = "failed"
)

// Site is a snapshot of a project's running CMS.
type Site struct {
	ProjectID string    `json:"projectId"`
	Target    string    `json:"target"`
	State     SiteState `json:"state"`
	URL       string    `json:"url"`
	// AdminURL is the CMS's own administration, when the runtime has one.
	AdminURL     string `json:"adminUrl,omitempty"`
	Error        string `json:"error,omitempty"`
	Refreshing   bool   `json:"refreshing,omitempty"`
	RefreshError string `json:"refreshError,omitempty"`
}

// LivePreparation describes work a preview may need before it can start.
// A zero byte estimate means that there is no reliable local estimate.
type LivePreparation struct {
	Kind             string `json:"kind"`
	ApproximateBytes int64  `json:"approximateBytes,omitempty"`
}

// LivePreflighter is an optional runtime capability. It must not start a
// preview, fetch files, or mutate project or cache state.
type LivePreflighter interface {
	Preflight(ctx context.Context, spec SiteSpec) (LivePreparation, error)
}

const LiveRuntimeRequired = "runtime-required"

// LiveProblem carries a stable, target-neutral code with diagnostics kept
// intact. The frontend chooses local-language guidance based on the code.
type LiveProblem struct {
	Code  string
	Err   error
	Tools []string
}

func (p *LiveProblem) Error() string { return p.Err.Error() }
func (p *LiveProblem) Unwrap() error { return p.Err }

// SiteRuntime boots and stops local CMS instances for one target.
type SiteRuntime interface {
	// Check reports whether prerequisites are installed, with a user-facing
	// explanation when they are not.
	Check(ctx context.Context) error
	Start(ctx context.Context, spec SiteSpec) (Site, error)
	Stop(ctx context.Context, projectID string) error
	Status(projectID string) Site
	StopAll(ctx context.Context) error
}

// AssetSize reports whether the source contains the named asset and its size.
// The canvas supplies metadata; byte-backed export sources supply actual files.
func (s Source) AssetSize(name string) (int64, bool) {
	if s.AssetMetadata != nil {
		file, ok := s.AssetMetadata[name]
		return file.Size, ok
	}
	data, ok := s.Assets[name]
	return int64(len(data)), ok
}

// DownloadInfo resolves metadata only in the separate captured catalog.
func (s Source) DownloadInfo(name string) (MediaInfo, bool) {
	if !design.DownloadFilename(name) {
		return MediaInfo{}, false
	}
	info, ok := s.DownloadMetadata[name]
	return info, ok && info.Size >= 0
}

// ShipDownload explicitly registers a selected file in this bundle, not a
// catalog directory. A separate application opener checks its snapshot.
func (s Source) ShipDownload(b *export.Bundle, dest, name string) bool {
	info, ok := s.DownloadInfo(name)
	if !ok {
		return false
	}
	if b.Media == nil {
		b.Media = map[string]export.MediaRef{}
	}
	b.Media[dest] = export.MediaRef{Name: export.DownloadMediaPrefix + name, Size: info.Size, Modified: info.Modified}
	return true
}

// AssetNames returns the source inventory in a stable order.
func (s Source) AssetNames() []string {
	if s.AssetMetadata != nil {
		return slices.Sorted(maps.Keys(s.AssetMetadata))
	}
	return slices.Sorted(maps.Keys(s.Assets))
}

// ShipAsset selects a file to publish without opening it. A caller supplying
// an in-memory source still gets a standalone bundle with inline file bytes.
func (s Source) ShipAsset(b *export.Bundle, dest, name string) {
	if s.AssetMetadata != nil {
		if f, ok := s.AssetMetadata[name]; ok {
			if b.Media == nil {
				b.Media = map[string]export.MediaRef{}
			}
			b.Media[dest] = export.MediaRef{Name: name, Size: f.Size, Modified: f.Modified}
		}
	} else if data, ok := s.Assets[name]; ok {
		if b.Files == nil {
			b.Files = map[string][]byte{}
		}
		b.Files[dest] = data
	}
}

// InlineMediaTarget declares the small special-case media inputs needed by
// a pure compiler (such as an icon check or screenshot conversion).
type InlineMediaTarget interface {
	InlineMediaNames(Source) []string
}

// CompileMediaTarget names media whose bytes Compile uses when they are
// there, such as the picture in a theme's preview. Unlike inline media they are
// never needed to judge compatibility, and a missing one is not an error.
type CompileMediaTarget interface {
	CompileMediaNames(Source) []string
}

// ImageExportTarget declares the preparation needed for published images.
// A nil width list requests dimensions without generating derivatives.
type ImageExportTarget interface {
	ImageExportWidths() []int
}

// ---- Storage ----------------------------------------------------------------

// MediaInfo describes one regular file without reading the content.
type MediaInfo struct {
	Size     int64
	Modified time.Time
}

// DownloadMediaStore represents the separate, non-public-by-default file area.
type DownloadMediaStore interface {
	ListDownloadMedia(ctx context.Context, layout project.Layout) (map[string]MediaInfo, error)
	WriteDownloadMedia(ctx context.Context, layout project.Layout, name string, data []byte) error
	OpenDownloadMedia(ctx context.Context, layout project.Layout, name string, expected MediaInfo) (io.ReadCloser, error)
}

// ProjectStore persists projects on disk.
type ProjectStore interface {
	// Create writes the folder layout, manifest and initial files (paths
	// relative to the project root). It refuses non-empty folders.
	Create(ctx context.Context, layout project.Layout, m project.Manifest, files map[string][]byte) error
	// Load reads and validates the manifest in dir.
	Load(ctx context.Context, dir string) (project.Manifest, error)
	// ReadTree reads every file under a folder, paths relative to it.
	// A missing folder is an empty tree.
	ReadTree(ctx context.Context, dir string) (map[string][]byte, error)
	// ListMedia inventories regular design/assets files without opening media.
	ListMedia(ctx context.Context, layout project.Layout) (map[string]MediaInfo, error)
	// OpenMedia opens one regular design/assets file; caller closes it.
	OpenMedia(ctx context.Context, layout project.Layout, name string) (io.ReadSeekCloser, error)
	// Thumbnail cache entries are derived, small project-local data.
	ReadThumbnailCache(ctx context.Context, layout project.Layout, key string) ([]byte, error)
	WriteThumbnailCache(ctx context.Context, layout project.Layout, key string, data []byte) error
	OpenResponsiveCache(ctx context.Context, layout project.Layout, name string) (io.ReadSeekCloser, error)
	WriteResponsiveCache(ctx context.Context, layout project.Layout, name string, data []byte) error
	// WriteFile exclusively publishes one regular relative path in root.
	// It returns an error matching fs.ErrExist without replacing a leaf.
	WriteFile(ctx context.Context, root, name string, data []byte) error
	// RemoveFile deletes one regular relative path in root, not a tree.
	RemoveFile(ctx context.Context, root, name string) error
	// WriteBuild updates the contents of a mounted, managed build folder.
	// Changed files are replaced atomically, and stale ones are removed.
	WriteBuild(ctx context.Context, dir string, output export.Bundle) error
}

// DesignStore loads and saves design documents with revision checks.
type DesignStore interface {
	LoadDesign(ctx context.Context, layout project.Layout) (design.Document, error)
	// SaveDesign writes doc if its Revision equals the stored revision, and
	// returns it with Revision+1. Otherwise it returns ErrConflict.
	SaveDesign(ctx context.Context, layout project.Layout, doc design.Document) (design.Document, error)
}

// Archiver writes a bundle as a zip, or as a folder.
type Archiver interface {
	// Zip writes dest, replacing it (the project's own exports/ folder).
	Zip(ctx context.Context, b export.Bundle, dest string) (int64, error)
	// ZipNew writes dest in a folder the user chose: the folder must exist
	// and dest must not.
	ZipNew(ctx context.Context, b export.Bundle, dest string) (int64, error)
	// Folder writes the bundle as parent/<root>, refusing a path that
	// exists, and returns that path and the bytes written. mkdir creates
	// parent when it is missing; otherwise parent must exist.
	Folder(ctx context.Context, b export.Bundle, parent string, mkdir bool) (string, int64, error)
}

// RecentEntry is one row of the recent projects list.
type RecentEntry struct {
	ID       string    `json:"id"`
	Name     string    `json:"name"`
	Dir      string    `json:"dir"`
	OpenedAt time.Time `json:"openedAt"`
}

// RecentProjects remembers projects the user opened, newest first.
type RecentProjects interface {
	List(ctx context.Context) ([]RecentEntry, error)
	Touch(ctx context.Context, e RecentEntry) error
	Forget(ctx context.Context, dir string) error
}

// ---- Starters ---------------------------------------------------------------

// StarterInfo describes what a project can start from.
type StarterInfo struct {
	ID          string              `json:"id"`
	Kind        project.StarterKind `json:"kind"`
	Name        string              `json:"name"`
	Description string              `json:"description"`
	// Kinds lists the project kinds this starter serves.
	Kinds []project.Kind `json:"kinds"`
	// Targets limits the starter to targets; empty means every target
	// (design starters are CMS-neutral).
	Targets []string `json:"targets"`
	// Category says what the site is for ("Restaurant and food").
	Category string `json:"category,omitempty"`
	// Pages and Languages (BCP 47, the first is the default) describe the
	// design, so choosing a starter does not mean opening every one.
	Pages     int      `json:"pages,omitempty"`
	Languages []string `json:"languages,omitempty"`
	// Bare marks a starter with little or no design of its own, listed
	// apart from the complete websites.
	Bare bool `json:"bare,omitempty"`
	// AddOn marks a starter that an add-on brought.
	AddOn bool `json:"addOn,omitempty"`
	// Product is set for a starter that is only shown, because it has yet to
	// be bought: what a plan must hold to open it.
	Product string `json:"product,omitempty"`
	// Views is how many pictures of its other pages it comes with.
	Views int `json:"views,omitempty"`
	// Translations holds the catalogue text by interface language.
	Translations map[string]StarterText `json:"translations,omitempty"`
}

// StarterText is a starter's catalogue text in one interface language.
type StarterText struct {
	Name        string `json:"name"`
	Description string `json:"description"`
	Category    string `json:"category,omitempty"`
}

// Serves reports whether the starter can begin a project of kind k on target.
func (s StarterInfo) Serves(k project.Kind, target string) bool {
	kindOK := false
	for _, x := range s.Kinds {
		kindOK = kindOK || x == k
	}
	if !kindOK {
		return false
	}
	if len(s.Targets) == 0 {
		return true
	}
	for _, t := range s.Targets {
		if t == target {
			return true
		}
	}
	return false
}

// Starter is a starter's content: a design, or extension files.
type Starter struct {
	Info   StarterInfo
	Design *design.Document
	Files  map[string][]byte
}

// Starters is the catalogue of starters.
type Starters interface {
	List() []StarterInfo
	Open(id string) (Starter, error)
	// Picture returns a picture an add-on's starter came with: cover.webp,
	// cover-large.webp or view-1.webp and up. The interface has the pictures
	// of the built-in ones itself.
	Picture(id, name string) ([]byte, error)
}

// Clock and IDs are injected so tests are deterministic.
type Clock interface{ Now() time.Time }
type IDs interface{ New() string }
