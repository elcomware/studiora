// Package studio holds the use cases of an open project: load and save its
// design, render the canvas preview, check and export to any target, and
// run the project on its home CMS.
//
// It never names a CMS. Everything CMS-specific comes from ports.Targets.
package studio

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log"
	"path/filepath"
	"slices"
	"strings"
	"sync"

	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

// PreviewTarget renders the Studio canvas. It is the static HTML target,
// which every design can compile to.
const PreviewTarget = "html"

// ErrNoDesign means the project kind has no design (plugins).
var ErrNoDesign = errors.New("plugin projects have no design; edit their code in your editor")

// Service implements the open-project use cases.
type Service struct {
	Store    ports.ProjectStore
	Designs  ports.DesignStore
	Targets  ports.Targets
	Archiver ports.Archiver
	Clock    ports.Clock
	// AddOns extend exports; nil when there are none.
	AddOns ports.AddOns
	// Settings are what add-ons keep in a project; nil when there are none.
	Settings ports.AddOnSettings
	// Library is the folder of sections saved for every project (R23),
	// in the user's app folder; "" when there is none.
	Library string

	projectMu      sync.Mutex
	projectWriters map[string]*projectWriter
	libraryMu      sync.Mutex

	mu                    sync.Mutex
	open                  map[string]string // project ID → folder, for the preview handler
	exportFolders         map[string]exportFolder
	preview               map[string]cached // project ID → last saved render
	canvasAssetID         string
	canvasAssetDir        string
	canvasAssetFiles      map[string]ports.MediaInfo
	canvasAssetGeneration uint64

	liveMu       sync.Mutex
	liveClosed   bool
	liveSessions map[string]*liveSession
}

type cached struct {
	revision int
	files    map[string][]byte
}

// Workspace is what Studio loads for a project.
type Workspace struct {
	Manifest project.Manifest `json:"manifest"`
	Dir      string           `json:"dir"`
	// Design is nil for plugin projects.
	Design *design.Document `json:"design"`
	// Targets lists every target with whether it can export this project.
	Targets []TargetChoice `json:"targets"`
}

// TargetChoice is one row of "Export as…".
type TargetChoice struct {
	ports.TargetInfo
	// Usable is false for planned targets and targets that cannot build
	// this kind of project; Reason says why.
	Usable        bool   `json:"usable"`
	Reason        string `json:"reason,omitempty"`
	Home          bool   `json:"home"`
	TargetVersion string `json:"targetVersion,omitempty"`
}

// Load opens a project for editing.
func (s *Service) Load(ctx context.Context, dir string) (Workspace, error) {
	m, err := s.Store.Load(ctx, dir)
	if err != nil {
		return Workspace{}, err
	}
	w := Workspace{Manifest: m, Dir: dir, Targets: s.choices(m)}
	if m.Kind.HasDesign() {
		d, err := s.Designs.LoadDesign(ctx, project.Layout{Root: dir})
		if err != nil {
			return Workspace{}, err
		}
		w.Design = &d
	}
	s.remember(m.ID, dir)
	return w, nil
}

func (s *Service) choices(m project.Manifest) []TargetChoice {
	var out []TargetChoice
	for _, info := range s.Targets.List() {
		c := TargetChoice{TargetInfo: info, Usable: true, Home: info.ID == m.Target}
		c.TargetVersion = info.EffectiveCapabilityVersion(m.Pins, c.Home)
		c.Capabilities = info.CapabilitiesAt(c.TargetVersion)
		switch {
		case info.Status != ports.TargetAvailable:
			c.Usable, c.Reason = false, "Planned for "+info.Milestone
		case !info.Supports(m.Kind):
			c.Usable, c.Reason = false, fmt.Sprintf("%s cannot build %s projects", info.Name, m.Kind)
		case m.Kind == project.KindPlugin && info.ID != m.Target:
			// Plugins are code for one CMS; they never convert.
			c.Usable, c.Reason = false, "Plugins are code written for one CMS and cannot be converted"
		}
		out = append(out, c)
	}
	return out
}

func (s *Service) remember(id, dir string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.open == nil {
		s.open = map[string]string{}
	}
	s.open[id] = dir
	s.invalidateCanvasFiles(id)
}

// Dir returns the folder of a project loaded in this session.
func (s *Service) Dir(projectID string) (string, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	d, ok := s.open[projectID]
	return d, ok
}

// SaveResult is the outcome of a save.
type SaveResult struct {
	Design design.Document `json:"design"`
	// Deprecated: live refresh errors are now reported by LiveStatus.
	LiveError string `json:"liveError,omitempty"`
}

// SaveDesign validates and writes the design. doc.Revision must be the
// revision the editor loaded; otherwise ports.ErrConflict.
func (s *Service) SaveDesign(ctx context.Context, dir string, doc design.Document) (SaveResult, error) {
	defer s.lockProject(dir)()
	return s.saveDesign(ctx, dir, doc)
}

// saveDesign is also used by a restore that already holds the project lock.
func (s *Service) saveDesign(ctx context.Context, dir string, doc design.Document) (SaveResult, error) {
	if err := doc.CheckReadableSchema(); err != nil {
		return SaveResult{}, err
	}
	m, err := s.Store.Load(ctx, dir)
	if err != nil {
		return SaveResult{}, err
	}
	if !m.Kind.HasDesign() {
		return SaveResult{}, ErrNoDesign
	}
	doc = doc.ForWrite()
	if err := doc.Validate(); err != nil {
		return SaveResult{}, err
	}
	saved, err := s.Designs.SaveDesign(ctx, project.Layout{Root: dir}, doc)
	if err != nil {
		return SaveResult{}, err
	}
	s.queueLiveRefresh(m.ID, dir, saved.Revision)
	return SaveResult{Design: saved}, nil
}

// material is what a target compiles, and what add-ons said before it does.
type material struct {
	ports.Source
	// languages are the bundles that show the languages of the pages.
	languages []export.Bundle
	issues    []design.Issue
	// splits says that pages became one page for each language.
	splits bool
}

// source gathers what a target compiles. The author's own previews also show
// the languages still being prepared.
func (s *Service) source(ctx context.Context, m project.Manifest, dir, target string, preview, prepared bool) (material, error) {
	return s.sourceWith(ctx, m, dir, target, preview, prepared, s.AddOns != nil && !preview)
}

// sourceWith asks add-ons to show the languages of a page only when they may.
func (s *Service) sourceWith(ctx context.Context, m project.Manifest, dir, target string, preview, prepared, ask bool) (material, error) {
	l := project.Layout{Root: dir}
	src := material{Source: ports.Source{ProjectID: m.ID, Kind: m.Kind, Name: m.Name, Slug: m.Slug, Preview: preview, Year: s.Clock.Now().Year()}}
	if m.Kind.HasDesign() {
		d, err := s.Designs.LoadDesign(ctx, l)
		if err != nil {
			return src, err
		}
		active := d.PublishedDesign()
		src.Design = &active
		if ask && active.HoldsLanguages(prepared) {
			asked := src.Source
			asked.Live = prepared
			src.languages, src.issues = s.AddOns.Languages(ctx, target, asked)
			if len(src.languages) > 0 && active.HasPageVersions() {
				src.languages, src.issues = nil, append(src.issues, design.Issue{Path: "site.locales", Disposition: "fallback", Message: pageVersionsMessage})
			}
		}
		if len(src.languages) > 0 {
			active, src.LanguagesInside = active.WithoutPageLanguages(), true
		} else {
			src.splits = active.HoldsLanguages(prepared)
			active = active.EachLanguage(prepared)
		}
		src.Version = d.Meta.Version
		if src.AssetMetadata, err = s.Store.ListMedia(ctx, l); err != nil {
			return src, err
		}
		if src.DownloadMetadata, err = s.downloadMetadata(ctx, l, active); err != nil {
			return src, err
		}
		return src, nil
	}
	files, err := s.Store.ReadTree(ctx, l.Plugin())
	src.Files = files
	return src, err
}

// prepareInlineMedia supplies only bytes explicitly needed for a target's
// bounded image validation or conversion; targets never access storage.
func (s *Service) prepareInlineMedia(ctx context.Context, l project.Layout, target ports.Target, src *ports.Source) error {
	inline, ok := target.(ports.InlineMediaTarget)
	if !ok || src.Design == nil {
		return nil
	}
	src.Assets = map[string][]byte{}
	return s.readMedia(ctx, l, src, inline.InlineMediaNames(*src))
}

// prepareCompileMedia adds the media a target draws with, leaving out any
// that are missing or too large to hold.
func (s *Service) prepareCompileMedia(ctx context.Context, l project.Layout, target ports.Target, src *ports.Source) error {
	draws, ok := target.(ports.CompileMediaTarget)
	if !ok || src.Design == nil {
		return nil
	}
	if src.Assets == nil {
		src.Assets = map[string][]byte{}
	}
	names := slices.DeleteFunc(draws.CompileMediaNames(*src), func(name string) bool {
		size, _ := src.AssetSize(name)
		return size > MaxAssetSize
	})
	return s.readMedia(ctx, l, src, names)
}

// readMedia puts the bytes of the named assets in src.Assets.
func (s *Service) readMedia(ctx context.Context, l project.Layout, src *ports.Source, names []string) error {
	for _, name := range names {
		size, exists := src.AssetSize(name)
		if !exists || size == 0 {
			continue
		}
		if _, loaded := src.Assets[name]; loaded {
			continue
		}
		if size > MaxAssetSize {
			return fmt.Errorf("asset %q: %w", name, ErrAssetSize)
		}
		file, err := s.Store.OpenMedia(ctx, l, name)
		if err != nil {
			return err
		}
		data, readErr := io.ReadAll(io.LimitReader(file, MaxAssetSize+1))
		closeErr := file.Close()
		if readErr != nil {
			return readErr
		}
		if closeErr != nil {
			return closeErr
		}
		if len(data) > MaxAssetSize || int64(len(data)) != size {
			return fmt.Errorf("asset %q changed while reading it", name)
		}
		src.Assets[name] = data
	}
	return nil
}

// PreviewFile returns one file of the canvas render of a loaded project,
// re-rendering only when the design revision changed.
func (s *Service) PreviewFile(ctx context.Context, projectID, name string) ([]byte, error) {
	if media, ok := strings.CutPrefix(name, "assets/"); ok {
		f, err := s.CanvasAsset(ctx, projectID, media)
		if err != nil {
			return nil, err
		}
		defer f.Close()
		return io.ReadAll(f)
	}
	dir, ok := s.Dir(projectID)
	if !ok {
		return nil, ports.ErrNotAProject
	}
	m, err := s.Store.Load(ctx, dir)
	if err != nil {
		return nil, err
	}
	if !m.Kind.HasDesign() {
		return nil, ErrNoDesign
	}
	// A hit needs only the design's revision; the canvas asks for many
	// generated files per render; media is served separately.
	d, err := s.Designs.LoadDesign(ctx, project.Layout{Root: dir})
	if err != nil {
		return nil, err
	}
	s.mu.Lock()
	c, hit := s.preview[projectID]
	s.mu.Unlock()
	if !hit || c.revision != d.Revision {
		src, err := s.source(ctx, m, dir, PreviewTarget, true, true)
		if err != nil {
			return nil, err
		}
		target, err := s.Targets.Get(PreviewTarget)
		if err != nil {
			return nil, err
		}
		bundles, err := target.Compile(src.Source)
		if err != nil {
			return nil, err
		}
		c = cached{revision: src.Design.Revision, files: map[string][]byte{}}
		for _, b := range bundles {
			for p, data := range b.Files {
				c.files[p[len(b.Root)+1:]] = data
			}
		}
		s.mu.Lock()
		if s.preview == nil {
			s.preview = map[string]cached{}
		}
		s.preview[projectID] = c
		s.mu.Unlock()
	}
	data, ok := c.files[name]
	if !ok {
		return nil, fmt.Errorf("%w: %s", errNotFound, name)
	}
	return data, nil
}

var errNotFound = errors.New("not in preview")

// IsNotFound reports whether a preview error is a missing file.
func IsNotFound(err error) bool { return errors.Is(err, errNotFound) }

// Compatibility lists what a target would drop or change for this project.
func (s *Service) Compatibility(ctx context.Context, dir, targetID string) ([]design.Issue, error) {
	_, target, src, err := s.prepare(ctx, dir, targetID)
	if err != nil {
		return nil, err
	}
	return s.issues(ctx, dir, target, src), nil
}

// issues names the author's own pages, however many languages each became.
func (s *Service) issues(ctx context.Context, dir string, target ports.Target, src material) []design.Issue {
	out := []design.Issue{}
	seen := map[design.Issue]bool{}
	add := func(found []design.Issue) {
		for _, issue := range found {
			if src.Design != nil {
				issue.Path = src.Design.OriginPath(issue.Path)
			}
			if !seen[issue] {
				seen[issue] = true
				out = append(out, issue)
			}
		}
	}
	add(target.Compatibility(src.Source))
	add(src.issues)
	if src.splits && exportedWithLanguagesInside(dir, target.Info().ID) {
		add([]design.Issue{{Path: "site.locales", Disposition: "fallback", Message: onePageMessage}})
	}
	if src.Design != nil {
		if d, err := s.Designs.LoadDesign(ctx, project.Layout{Root: dir}); err == nil {
			add(d.PublishedDesign().UntranslatedIssues())
		}
	}
	return out
}

func (s *Service) prepare(ctx context.Context, dir, targetID string) (project.Manifest, ports.Target, material, error) {
	m, err := s.Store.Load(ctx, dir)
	if err != nil {
		return m, nil, material{}, err
	}
	for _, c := range s.choices(m) {
		if c.ID == targetID && !c.Usable {
			return m, nil, material{}, fmt.Errorf("%w: %s", ports.ErrNotAvailable, c.Reason)
		}
	}
	target, err := s.Targets.Get(targetID)
	if err != nil {
		return m, nil, material{}, err
	}
	src, err := s.source(ctx, m, dir, targetID, false, false)
	src.TargetVersion = target.Info().EffectiveCapabilityVersion(m.Pins, m.Target == targetID)
	if err == nil {
		err = s.prepareInlineMedia(ctx, project.Layout{Root: dir}, target, &src.Source)
	}
	return m, target, src, err
}

// ExportResult lists the zips written and what the target left out.
type ExportResult struct {
	Folder    string            `json:"folder,omitempty"`
	Artifacts []export.Artifact `json:"artifacts"`
	Issues    []design.Issue    `json:"issues"`
}

// ExportOptions say how and where an export is written.
type ExportOptions struct {
	// Folder writes each bundle as a folder instead of a zip.
	Folder bool `json:"folder"`
	// Dest is an existing folder to write into; "" means the project's
	// exports/ folder.
	Dest string `json:"dest"`
}

// ExportAs compiles the project for a target and writes one zip per bundle
// into exports/.
func (s *Service) ExportAs(ctx context.Context, dir, targetID string) (ExportResult, error) {
	return s.ExportTo(ctx, dir, targetID, ExportOptions{})
}

// ExportTo compiles the project for a target and writes one zip or folder
// per bundle into opt.Dest (default exports/). Outside exports/ it never
// replaces anything: an existing zip or folder of the same name is refused.
func (s *Service) ExportTo(ctx context.Context, dir, targetID string, opt ExportOptions) (ExportResult, error) {
	out := project.Layout{Root: dir}.Exports()
	if opt.Dest != "" {
		if !filepath.IsAbs(opt.Dest) {
			return ExportResult{}, fmt.Errorf("choose a full folder path, got %q", opt.Dest)
		}
		out = filepath.Clean(opt.Dest)
	}
	m, target, src, err := s.prepare(ctx, dir, targetID)
	if err != nil {
		return ExportResult{}, err
	}
	res := ExportResult{Artifacts: []export.Artifact{}, Issues: s.issues(ctx, dir, target, src)}
	for _, issue := range res.Issues {
		if issue.Blocking {
			if issue.Code == "section-sample-copy" {
				return res, fmt.Errorf("review the sample copy before exporting: %s", issue.Error())
			}
			return res, fmt.Errorf("finish or remove unfinished media before exporting: %s", issue.Error())
		}
	}
	layout := project.Layout{Root: dir}
	if err := s.prepareCompileMedia(ctx, layout, target, &src.Source); err != nil {
		return res, err
	}
	if err := s.prepareImageExport(ctx, target, layout, &src.Source); err != nil {
		return res, err
	}
	bundles, err := target.Compile(src.Source)
	if err != nil {
		return res, err
	}
	bundles = append(bundles, src.languages...)
	if s.AddOns != nil {
		// An add-on that fails is reported and never stops the export.
		extra, issues := s.AddOns.Bundles(ctx, targetID, src.Source, bundles)
		bundles, res.Issues = append(bundles, extra...), append(res.Issues, issues...)
		if bundles, issues, err = s.addOnFiles(ctx, layout, targetID, src.Source, bundles); err != nil {
			return res, err
		}
		res.Issues = append(res.Issues, issues...)
	}
	inExports := out == layout.Exports()
	for _, b := range bundles {
		b.OpenMedia = func(ctx context.Context, name string) (io.ReadCloser, error) {
			return s.openSourceMedia(ctx, layout, src.Source, name)
		}
		if opt.Folder {
			dest, n, err := s.Archiver.Folder(ctx, b, out, inExports)
			if err != nil {
				return res, err
			}
			res.Artifacts = append(res.Artifacts, export.Artifact{Target: targetID, Kind: b.Kind, Path: dest, Bytes: n})
			continue
		}
		dest := filepath.Join(out, b.FileName(m.Slug, targetID, s.Clock.Now()))
		zip := s.Archiver.Zip
		if !inExports {
			zip = s.Archiver.ZipNew
		}
		n, err := zip(ctx, b, dest)
		if err != nil {
			return res, err
		}
		res.Artifacts = append(res.Artifacts, export.Artifact{Target: targetID, Kind: b.Kind, Path: dest, Bytes: n})
	}
	if len(res.Artifacts) > 0 {
		res.Folder = s.rememberExportFolder(dir, out)
		if m.Kind.HasDesign() {
			rememberLanguages(dir, targetID, len(src.languages) > 0)
		}
	}
	return res, nil
}

// ---- Live site on the home CMS ----------------------------------------------

func (s *Service) runtime(m project.Manifest) (ports.SiteRuntime, error) {
	rt, ok := s.Targets.Runtime(m.Target)
	if !ok {
		return nil, fmt.Errorf("%w: %s has no live preview; the canvas shows the design", ports.ErrNotAvailable, m.Target)
	}
	return rt, nil
}

// build compiles the project for its home target into .studiora/build. It
// returns the plugins of add-ons in it. Those of an earlier build stay when an
// add-on now fails, because the CMS has their folders in use.
func (s *Service) build(ctx context.Context, m project.Manifest, dir string, running bool, earlier []export.Bundle) ([]export.Bundle, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	target, err := s.Targets.Get(m.Target)
	if err != nil {
		return nil, err
	}
	src, err := s.source(ctx, m, dir, m.Target, false, true)
	if err == nil && running && slices.ContainsFunc(src.languages, func(b export.Bundle) bool { return !holds(earlier, b.Root) }) {
		// The running CMS cannot switch that plugin on before its next start.
		src, err = s.sourceWith(ctx, m, dir, m.Target, false, true, false)
	}
	if err != nil {
		return nil, err
	}
	layout := project.Layout{Root: dir}
	if err := s.prepareInlineMedia(ctx, layout, target, &src.Source); err != nil {
		return nil, err
	}
	src.Live = true
	if err := s.prepareCompileMedia(ctx, layout, target, &src.Source); err != nil {
		return nil, err
	}
	if err := s.prepareImageExport(ctx, target, layout, &src.Source); err != nil {
		return nil, err
	}
	bundles, err := target.Compile(src.Source)
	if err != nil {
		return nil, err
	}
	plugins := s.livePlugins(ctx, m.Target, src, bundles, earlier)
	bundles = append(bundles, plugins...)
	output := export.Bundle{
		Files: map[string][]byte{},
		Media: map[string]export.MediaRef{},
		OpenMedia: func(ctx context.Context, name string) (io.ReadCloser, error) {
			return s.openSourceMedia(ctx, layout, src.Source, name)
		},
	}
	for _, b := range bundles {
		for p, data := range b.Files {
			delete(output.Media, p)
			output.Files[p] = data
		}
		for p, ref := range b.Media {
			delete(output.Files, p)
			output.Media[p] = ref
		}
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	return plugins, s.Store.WriteBuild(ctx, layout.Build(m.Target), output)
}

// livePlugins asks the add-ons for the plugins a preview can switch on.
func (s *Service) livePlugins(ctx context.Context, target string, src material, own, earlier []export.Bundle) []export.Bundle {
	if s.AddOns == nil {
		return nil
	}
	added, issues := s.AddOns.Bundles(ctx, target, src.Source, slices.Concat(own, src.languages))
	added = slices.Concat(src.languages, added)
	for _, issue := range slices.Concat(src.issues, issues) {
		log.Printf("live preview: %s", issue.Message)
	}
	plugins := slices.DeleteFunc(added, func(b export.Bundle) bool { return b.Activate == "" })
	for _, old := range earlier {
		if !holds(plugins, old.Root) {
			plugins = append(plugins, old)
		}
	}
	return plugins
}

func holds(plugins []export.Bundle, root string) bool {
	return slices.ContainsFunc(plugins, func(b export.Bundle) bool { return b.Root == root })
}

// CheckLive reports whether the home target's runtime can run here.
func (s *Service) CheckLive(ctx context.Context, dir string) error {
	m, err := s.Store.Load(ctx, dir)
	if err != nil {
		return err
	}
	rt, err := s.runtime(m)
	if err != nil {
		return err
	}
	return rt.Check(ctx)
}

// PrepareLive reads prerequisites and optional cached-runtime evidence.
func (s *Service) PrepareLive(ctx context.Context, dir string) (ports.LivePreparation, error) {
	m, err := s.Store.Load(ctx, dir)
	if err != nil {
		return ports.LivePreparation{}, err
	}
	rt, err := s.runtime(m)
	if err != nil {
		return ports.LivePreparation{}, err
	}
	if inspect, ok := rt.(ports.LivePreflighter); ok {
		l := project.Layout{Root: dir}
		return inspect.Preflight(ctx, ports.SiteSpec{
			ProjectID: m.ID, Name: m.Name, Slug: m.Slug, Kind: m.Kind,
			Layout: l, BuildDir: l.Build(m.Target), Pins: m.Pins,
		})
	}
	return ports.LivePreparation{}, rt.Check(ctx)
}

// StartLive builds the project and boots it on its home CMS.
func (s *Service) StartLive(ctx context.Context, dir string) (ports.Site, error) {
	m, err := s.Store.Load(ctx, dir)
	if err != nil {
		return ports.Site{}, err
	}
	rt, err := s.runtime(m)
	if err != nil {
		return ports.Site{}, err
	}
	return s.startSession(ctx, m, dir, rt)
}

// StopLive stops a project's live site.
func (s *Service) StopLive(ctx context.Context, dir string) error {
	m, err := s.Store.Load(ctx, dir)
	if err != nil {
		return err
	}
	rt, err := s.runtime(m)
	if err != nil {
		return err
	}
	return s.stopSession(ctx, m, rt)
}

// LiveStatus returns a project's live site state.
func (s *Service) LiveStatus(ctx context.Context, dir string) (ports.Site, error) {
	m, err := s.Store.Load(ctx, dir)
	if err != nil {
		return ports.Site{}, err
	}
	rt, err := s.runtime(m)
	if err != nil {
		return ports.Site{ProjectID: m.ID, Target: m.Target, State: ports.SiteStopped}, nil
	}
	s.liveMu.Lock()
	defer s.liveMu.Unlock()
	site := rt.Status(m.ID)
	if run := s.liveSessions[m.ID]; run != nil {
		if run.booting {
			site.State = ports.SiteStarting
		} else {
			site.Refreshing = run.done != nil
			site.RefreshError = run.lastErr
		}
	}
	return site, nil
}
