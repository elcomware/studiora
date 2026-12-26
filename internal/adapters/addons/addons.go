// Package addons loads signed packs from the user's add-ons folder and runs
// their code. The code is WebAssembly in a sandbox: it gets one request on
// standard input, answers on standard output, and has no files, network,
// clock or environment.
package addons

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/tetratelabs/wazero"
	"github.com/tetratelabs/wazero/imports/wasi_snapshot_preview1"

	"studiora/internal/domain/addon"
	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

// Ext is the file extension of a pack.
const Ext = ".studiora-addon"

// callTime is how long one call may take. Tests shorten it.
var callTime = 10 * time.Second

const (
	memoryPages = 4096 // of 64 KiB: 256 MiB
	maxAnswer   = 64 << 20
)

// Set implements ports.AddOns with the packs that may run on this computer.
type Set struct {
	// Dir holds the packs, Licences the licence files, and Computer is the
	// file with this computer's code.
	Dir, Licences, Computer string
	Keys                    addon.Keys
	// Clock tells when a paid year ends; nil is the computer's own.
	Clock ports.Clock

	// mu is held for reading while packs run, and for writing while what is
	// installed changes.
	mu       sync.RWMutex
	loaded   bool
	closed   bool
	lastDay  string // the first day on which a licence in use shuts, or ""
	licences []addon.Licence
	packs    []*pack
	showcase *pack // what can be bought, or nil
	problems []ports.AddOnProblem
}

var _ ports.AddOns = (*Set)(nil)

type pack struct {
	addon.Manifest
	code []byte
	// files is the checked pack, kept only when it brings or shows starters.
	files fs.FS
	// panel holds the checked files of the pack's screen, if it has one.
	panel map[string][]byte

	once    sync.Once
	runtime wazero.Runtime
	module  wazero.CompiledModule
	err     error
}

func (s *Set) now() time.Time {
	if s.Clock == nil {
		return time.Now()
	}
	return s.Clock.Now()
}

// current reports whether what was read still holds: an app that stays open
// must notice the day a licence shuts.
func (s *Set) current() bool {
	return s.closed || s.loaded && (s.lastDay == "" || s.now().UTC().Format(time.DateOnly) <= s.lastDay)
}

// hold reads what is installed, once, and keeps it in use until release.
func (s *Set) hold() (release func()) {
	s.mu.RLock()
	if s.current() {
		return s.mu.RUnlock
	}
	s.mu.RUnlock()
	s.mu.Lock()
	if !s.current() {
		s.free(context.Background())
		s.read()
	}
	s.mu.Unlock()
	s.mu.RLock()
	return s.mu.RUnlock
}

// Load prepares the packs' code. That takes seconds, so the app does it in
// the background.
func (s *Set) Load(ctx context.Context) {
	defer s.hold()()
	for _, p := range s.packs {
		if slices.ContainsFunc(p.Hooks, func(hook string) bool {
			return hook == addon.HookBundles || hook == addon.HookLanguages || hook == addon.HookFiles
		}) {
			_ = p.prepare(ctx)
		}
	}
}

// Starters returns the packs that add designs to the starter gallery, each
// with a designs folder like the app's own.
func (s *Set) Starters() []fs.FS {
	defer s.hold()()
	var out []fs.FS
	for _, p := range s.packs {
		if p.files != nil {
			out = append(out, p.files)
		}
	}
	return out
}

// Showcase returns the pack that tells which starters can be bought, laid out
// like the app's own designs but without them, if there is one.
func (s *Set) Showcase() []fs.FS {
	defer s.hold()()
	if s.showcase == nil {
		return nil
	}
	return []fs.FS{s.showcase.files}
}

// Installed lists what is in use and what was left out.
func (s *Set) Installed() ports.InstalledAddOns {
	defer s.hold()()
	out := ports.InstalledAddOns{Licences: slices.Clone(s.licences), Problems: slices.Clone(s.problems)}
	for _, p := range s.packs {
		out.Packs = append(out.Packs, p.Manifest)
	}
	if s.showcase != nil {
		out.Showcase = &s.showcase.Manifest
	}
	return out
}

// read needs mu for writing.
func (s *Set) read() {
	s.loaded, s.licences, s.packs, s.showcase, s.problems, s.lastDay = true, nil, nil, nil, nil, ""
	now := s.now()
	fail := func(file string, err error) {
		s.problems = append(s.problems, ports.AddOnProblem{File: filepath.Base(file), Err: err})
	}
	entries, err := os.ReadDir(s.Dir)
	if err != nil && !errors.Is(err, fs.ErrNotExist) {
		fail(s.Dir, err)
	}
	var files []string
	for _, entry := range entries {
		if strings.HasSuffix(entry.Name(), Ext) {
			files = append(files, filepath.Join(s.Dir, entry.Name()))
		}
	}
	s.readLicences(fail)
	for _, l := range s.licences {
		if day := l.LastDay(); l.Open(now) == nil && (s.lastDay == "" || day < s.lastDay) {
			s.lastDay = day
		}
	}
	newest, unlicensed := map[string]*pack{}, false
	for _, file := range files {
		contents, archive, err := readPack(file)
		var m addon.Manifest
		if err == nil {
			m, err = addon.VerifyFiles(contents, s.Keys)
		}
		if err == nil && m.Free() {
			if s.showcase == nil || s.showcase.Released < m.Released {
				s.showcase = &pack{Manifest: m, files: archive}
			}
			continue
		}
		// Without any licence, one line says it for all packs.
		if len(s.licences) == 0 {
			unlicensed = true
			continue
		}
		if err != nil {
			fail(file, err)
			continue
		}
		if err := allowed(s.licences, m, now); err != nil {
			s.problems = append(s.problems, ports.AddOnProblem{File: filepath.Base(file), Err: err, Pack: &m})
			continue
		}
		// An older version stays in use when the newer one is not covered.
		if old := newest[m.ID]; old == nil || old.Released < m.Released {
			p := &pack{Manifest: m, code: contents[addon.CodeFile]}
			if slices.Contains(m.Hooks, addon.HookStarters) {
				p.files = archive
			}
			p.panel = panelFiles(m, contents)
			newest[m.ID] = p
		}
	}
	if unlicensed && len(s.problems) == 0 {
		fail(s.Licences, ports.ErrNoLicence)
	}
	for _, p := range newest {
		s.packs = append(s.packs, p)
	}
	slices.SortFunc(s.packs, func(a, b *pack) int { return strings.Compare(a.ID, b.ID) })
}

func (s *Set) readLicences(fail func(file string, err error)) {
	entries, err := os.ReadDir(s.Licences)
	if err != nil && !errors.Is(err, fs.ErrNotExist) {
		fail(s.Licences, err)
	}
	code, _ := os.ReadFile(s.Computer)
	computer := strings.TrimSpace(string(code))
	for _, entry := range entries {
		if !strings.HasSuffix(entry.Name(), licenceExt) {
			continue
		}
		data, err := os.ReadFile(filepath.Join(s.Licences, entry.Name()))
		var licence addon.Licence
		if err == nil {
			licence, err = addon.ReadLicence(data, computer, s.Keys)
		}
		if err != nil {
			fail(entry.Name(), err)
			continue
		}
		s.licences = append(s.licences, licence)
	}
}

// allowed reports whether one of the licences lets a pack run. A licence that
// had it says more than one that never did.
func allowed(licences []addon.Licence, m addon.Manifest, now time.Time) error {
	reason := addon.ErrNotCovered
	for _, licence := range licences {
		err := licence.Allows(m)
		if err == nil {
			err = licence.Open(now)
		}
		if err == nil {
			return nil
		}
		if err != addon.ErrNotCovered {
			reason = err
		}
	}
	return reason
}

// Close frees the prepared code. Nothing runs afterwards.
func (s *Set) Close(ctx context.Context) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.free(ctx)
	s.closed, s.packs, s.showcase, s.problems = true, nil, nil, nil
}

func (s *Set) free(ctx context.Context) {
	for _, p := range s.packs {
		if p.runtime != nil {
			_ = p.runtime.Close(ctx)
		}
	}
}

func (p *pack) prepare(ctx context.Context) error {
	p.once.Do(func() {
		// Preparing outlives the call that asked for it first.
		ctx := context.WithoutCancel(ctx)
		p.runtime = wazero.NewRuntimeWithConfig(ctx, wazero.NewRuntimeConfig().
			WithMemoryLimitPages(memoryPages).WithCloseOnContextDone(true))
		if _, p.err = wasi_snapshot_preview1.Instantiate(ctx, p.runtime); p.err == nil {
			p.module, p.err = p.runtime.CompileModule(ctx, p.code)
		}
		p.code = nil
	})
	return p.err
}

// call runs the pack once.
func (p *pack) call(ctx context.Context, request, answer any) error {
	if err := p.prepare(ctx); err != nil {
		return err
	}
	in, err := json.Marshal(request)
	if err != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(ctx, callTime)
	defer cancel()
	out, errs := limited{max: maxAnswer}, limited{max: 4 << 10}
	module, err := p.runtime.InstantiateModule(ctx, p.module, wazero.NewModuleConfig().WithName("").
		WithStdin(bytes.NewReader(in)).WithStdout(&out).WithStderr(&errs))
	if module != nil {
		_ = module.Close(ctx)
	}
	if err != nil {
		return fmt.Errorf("%w: %s", err, strings.TrimSpace(errs.String()))
	}
	return json.Unmarshal(out.Bytes(), answer)
}

type limited struct {
	bytes.Buffer
	max int
}

func (l *limited) Write(p []byte) (int, error) {
	if l.Len()+len(p) > l.max {
		return 0, errors.New("the answer is too long")
	}
	return l.Buffer.Write(p)
}

// request is what a pack reads, contract 1.
type request struct {
	Contract  int              `json:"contract"`
	Hook      string           `json:"hook"`
	Target    string           `json:"target"`
	Kind      project.Kind     `json:"kind"`
	Live      bool             `json:"live"`
	Name      string           `json:"name"`
	Slug      string           `json:"slug"`
	SiteTitle string           `json:"siteTitle"`
	Design    *design.Document `json:"design"`
	// Settings and Bundle are only for the hook "files".
	Settings json.RawMessage `json:"settings,omitempty"`
	Bundle   *ownBundle      `json:"bundle,omitempty"`
}

type bundlesAnswer struct {
	Bundles []struct {
		Kind    export.Kind       `json:"kind"`
		Root    string            `json:"root"`
		Version string            `json:"version"`
		Files   map[string][]byte `json:"files"`
		// Activate is optional: the file a live preview switches on.
		Activate string `json:"activate"`
	} `json:"bundles"`
}

// Bundles implements ports.AddOns.
func (s *Set) Bundles(ctx context.Context, target string, src ports.Source, own []export.Bundle) ([]export.Bundle, []design.Issue) {
	return s.ask(ctx, addon.HookBundles, target, src, own)
}

// Languages implements ports.AddOns.
func (s *Set) Languages(ctx context.Context, target string, src ports.Source) ([]export.Bundle, []design.Issue) {
	return s.ask(ctx, addon.HookLanguages, target, src, nil)
}

func (s *Set) ask(ctx context.Context, hook, target string, src ports.Source, own []export.Bundle) ([]export.Bundle, []design.Issue) {
	defer s.hold()()
	taken := map[string]bool{}
	for _, b := range own {
		taken[b.Root], taken[b.Name] = true, true
	}
	var out []export.Bundle
	var issues []design.Issue
	for _, p := range s.packs {
		if !p.Runs(hook, target, src.Kind) {
			continue
		}
		added, err := p.bundles(ctx, hook, target, src, taken)
		if err != nil {
			issues = append(issues, design.Issue{Path: "add-on/" + p.ID, Code: "addon-failed-" + p.ID, Disposition: "omitted",
				Message: fmt.Sprintf("The add-on %q could not finish, so the export leaves its files out (%v).", p.Name["en"], err)})
			continue
		}
		for _, b := range added {
			taken[b.Root] = true
		}
		out = append(out, added...)
	}
	for _, p := range s.locked() {
		if p.Runs(hook, target, src.Kind) {
			issues = append(issues, design.Issue{Path: "add-on/" + p.ID, Code: "addon-locked-" + p.ID, Disposition: "omitted",
				Message: fmt.Sprintf("The add-on %q is locked, so the export leaves its files out. Renew it on the Add-ons screen to have them again.", p.Name["en"])})
		}
	}
	return out, issues
}

func (p *pack) bundles(ctx context.Context, hook, target string, src ports.Source, taken map[string]bool) ([]export.Bundle, error) {
	var answer bundlesAnswer
	err := p.call(ctx, request{Contract: addon.Contract, Hook: hook, Target: target, Kind: src.Kind, Live: src.Live,
		Name: src.Name, Slug: src.Slug, SiteTitle: src.SiteTitle(), Design: src.Design}, &answer)
	if err != nil {
		return nil, err
	}
	var out []export.Bundle
	mine := map[string]bool{}
	for _, b := range answer.Bundles {
		switch {
		case b.Kind != export.KindPlugin:
			return nil, fmt.Errorf("it may not add a %q bundle", b.Kind)
		case !addon.ID.MatchString(b.Root) || !version(b.Version):
			return nil, errors.New("its files have no valid name or version")
		case taken[b.Root] || mine[b.Root]:
			return nil, fmt.Errorf("the name %s is already used", b.Root)
		case len(b.Files) == 0:
			return nil, fmt.Errorf("%s is empty", b.Root)
		}
		for name := range b.Files {
			if !safePath(name, b.Root) {
				return nil, fmt.Errorf("the path %q is not allowed", name)
			}
		}
		if _, ok := b.Files[b.Activate]; b.Activate != "" && !ok {
			return nil, fmt.Errorf("it has no file %q to activate", b.Activate)
		}
		mine[b.Root] = true
		out = append(out, export.Bundle{Kind: b.Kind, Root: b.Root, Name: b.Root, Version: b.Version, Files: b.Files, Activate: b.Activate})
	}
	return out, nil
}

// version keeps a version usable in a file name.
func version(v string) bool {
	return v != "" && len(v) <= 40 && strings.Trim(v, "0123456789abcdefghijklmnopqrstuvwxyz.-") == "" && !strings.Contains(v, "..")
}

func safePath(name, root string) bool {
	return fs.ValidPath(name) && strings.HasPrefix(name, root+"/") && !strings.ContainsAny(name, "\\:\x00") &&
		!export.Excluded(path.Clean(name))
}
