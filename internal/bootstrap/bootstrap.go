// Package bootstrap is the composition root: it builds adapters, wires them
// into the application services and starts Wails. It is the only package
// that knows every other package.
package bootstrap

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"studiora/internal/adapters/addons"
	"studiora/internal/adapters/archive"
	"studiora/internal/adapters/fsstore"
	"studiora/internal/adapters/licences"
	"studiora/internal/adapters/pluginfs"
	"studiora/internal/adapters/recents"
	"studiora/internal/adapters/starters"
	"studiora/internal/adapters/targets/drupal"
	"studiora/internal/adapters/targets/drupal/preview"
	"studiora/internal/adapters/targets/html"
	"studiora/internal/adapters/targets/registry"
	"studiora/internal/adapters/targets/woocommerce"
	"studiora/internal/adapters/targets/wordpress"
	"studiora/internal/adapters/targets/wordpress/playground"
	"studiora/internal/adapters/writercheckpoint"
	"studiora/internal/application/activation"
	"studiora/internal/application/projects"
	"studiora/internal/application/studio"
	"studiora/internal/presentation/desktop"
	embedded "studiora/starters"
)

// AppName is used for config and cache folders.
const AppName = "studiora"

type systemClock struct{}

func (systemClock) Now() time.Time { return time.Now() }

type randomIDs struct{}

func (randomIDs) New() string {
	b := make([]byte, 8)
	_, _ = rand.Read(b)
	return "p_" + hex.EncodeToString(b)
}

// Paths are the per-user folders the app writes to.
type Paths struct {
	Config string // recent projects
	Cache  string // extracted plugin
}

// DefaultPaths uses the OS conventions (XDG on Linux).
func DefaultPaths() (Paths, error) {
	cfg, err := os.UserConfigDir()
	if err != nil {
		return Paths{}, err
	}
	cache, err := os.UserCacheDir()
	if err != nil {
		return Paths{}, err
	}
	return Paths{Config: filepath.Join(cfg, AppName), Cache: filepath.Join(cache, AppName)}, nil
}

// Services is the wired object graph, separate from Wails so it can be
// built and tested headless.
type Services struct {
	stopOnce     sync.Once
	API          *desktop.API
	Preview      desktop.PreviewHandler
	Starters     desktop.StarterPreviewHandler
	Targets      *registry.Registry
	NativeWriter *studio.WriterCheckpoints
	// Runtimes are stopped on shutdown.
	Runtimes []interface{ StopAll(context.Context) error }
	// CompanionDir is the extracted companion plugin (WordPress target).
	CompanionDir string
	AddOns       *addons.Set
}

// Build wires everything except the GUI implementations of windows/dialogs.
// Adding a CMS means adding its target (and runtime, if it has one) here.
func Build(p Paths, windows desktop.Windows, dialogs desktop.Dialogs) (*Services, error) {
	if err := os.MkdirAll(p.Config, 0755); err != nil {
		return nil, fmt.Errorf("prepare Studio configuration: %w", err)
	}
	companion, err := wordpress.Companion()
	if err != nil {
		return nil, err
	}
	companionDir, err := pluginfs.Extract(companion, filepath.Join(p.Cache, "plugins"))
	if err != nil {
		return nil, fmt.Errorf("prepare Studiora companion plugin: %w", err)
	}
	drupalSite, err := preview.Site()
	if err != nil {
		return nil, err
	}
	drupalSiteDir, err := pluginfs.Extract(drupalSite, filepath.Join(p.Cache, "drupal"))
	if err != nil {
		return nil, fmt.Errorf("prepare the Drupal preview: %w", err)
	}
	wpRuntime := &playground.Runtime{CompanionDir: companionDir, CacheDir: filepath.Join(p.Cache, "npm")}
	drupalRuntime := &playground.Runtime{CacheDir: filepath.Join(p.Cache, "npm"),
		Kit: &preview.Kit{CacheDir: filepath.Join(p.Cache, "drupal"), SiteDir: drupalSiteDir}}
	for _, rt := range []*playground.Runtime{wpRuntime, drupalRuntime} {
		rt.Package = os.Getenv("STUDIORA_PLAYGROUND_PACKAGE")
		rt.Engine = playground.Engine(os.Getenv("STUDIORA_PLAYGROUND_ENGINE")) // node or docker
	}

	targets := registry.New().
		Add(wordpress.Target{}, wpRuntime).
		Add(html.Target{}, nil).
		Add(woocommerce.Target{}, nil).
		Add(drupal.Target{}, drupalRuntime)
	for _, planned := range registry.Planned {
		targets.Plan(planned)
	}

	store := &fsstore.Store{}
	clock := systemClock{}
	packs := &addons.Set{Dir: envOr("STUDIORA_ADDONS_DIR", filepath.Join(p.Config, "addons")),
		Licences: envOr("STUDIORA_LICENCES_DIR", filepath.Join(p.Config, "licences")),
		Computer: filepath.Join(p.Config, "computer"), Keys: trustedKeys(), Clock: clock}
	studioSvc := &studio.Service{Store: store, Designs: store, Targets: targets, Archiver: archive.Zip{}, Clock: clock, AddOns: packs, Settings: store,
		Library: filepath.Join(p.Config, "library")}
	catalog := starters.New(embedded.Designs, embedded.Plugins)
	catalog.Added, catalog.Showcase = packs.Starters, packs.Showcase
	projectSvc := &projects.Service{
		Store:    store,
		Recents:  &recents.File{Path: filepath.Join(p.Config, "recent.json")},
		Starters: catalog,
		Targets:  targets,
		Clock:    clock,
		IDs:      randomIDs{},
	}
	api := &desktop.API{
		Projects: projectSvc,
		Studio:   studioSvc,
		Windows:  windows,
		Dialogs:  dialogs,
		Panels:   packs,
		Activation: &activation.Service{Store: packs, Clock: clock,
			Trusted: len(packs.Keys.Packs) > 0 && len(packs.Keys.Licences) > 0},
	}
	if address := licenceService(); address != "" {
		api.Activation.Shop, api.Activation.Page = licences.Client{Base: address}, address
	}
	return &Services{
		API: api, Preview: desktop.PreviewHandler{Studio: studioSvc}, Starters: desktop.StarterPreviewHandler{Projects: projectSvc},
		Targets: targets,
		NativeWriter: &studio.WriterCheckpoints{Studio: studioSvc,
			Storage: &writercheckpoint.Store{Dir: filepath.Join(p.Config, "writer-recovery")}},
		Runtimes:     []interface{ StopAll(context.Context) error }{wpRuntime, drupalRuntime},
		CompanionDir: companionDir,
		AddOns:       packs,
	}, nil
}

func envOr(name, fallback string) string {
	if value := os.Getenv(name); value != "" {
		return value
	}
	return fallback
}

// PrepareAddOns readies the add-ons' code in the background, so that the
// first export does not wait for it, and logs the ones left out.
func (s *Services) PrepareAddOns() {
	go func() {
		s.AddOns.Load(context.Background())
		for _, problem := range s.AddOns.Installed().Problems {
			log.Printf("add-on %s is not used: %v", problem.File, problem.Err)
		}
		for {
			s.API.Activation.RefreshWhenOld(context.Background())
			time.Sleep(6 * time.Hour)
		}
	}()
}

// Handler serves the frontend, the canvas under /preview/, the starter
// gallery's thumbnails under /starter-preview/ and add-on screens under
// /add-on/.
func (s *Services) Handler(assets http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.URL.Path, desktop.PreviewPrefix) {
			s.Preview.ServeHTTP(w, r)
			return
		}
		if strings.HasPrefix(r.URL.Path, desktop.StarterPreviewPrefix) {
			s.Starters.ServeHTTP(w, r)
			return
		}
		if strings.HasPrefix(r.URL.Path, desktop.AddOnPrefix) {
			desktop.AddOnHandler{Panels: s.AddOns}.ServeHTTP(w, r)
			return
		}
		assets.ServeHTTP(w, r)
	})
}

// Shutdown stops every running site so no CMS outlives the app.
//
// It runs once; a second call (Wails' shutdown hook and the end of Run can
// both call it) waits until the first has finished, so the process never
// exits while live sites are still being stopped.
func (s *Services) Shutdown() {
	s.stopOnce.Do(func() {
		ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
		defer cancel()
		_ = s.API.Studio.ShutdownLive(ctx)
		for _, rt := range s.Runtimes {
			_ = rt.StopAll(ctx)
		}
		s.AddOns.Close(ctx)
	})
}
