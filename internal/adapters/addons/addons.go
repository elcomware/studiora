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

// Problem is a pack or licence that cannot be used, and why.
type Problem struct {
	File string
	Err  error
}

// Set implements ports.AddOns with the packs that may run on this computer.
type Set struct {
	// Dir holds the packs, Licence is the licence file, and Computer the
	// file with this computer's code.
	Dir, Licence, Computer string
	Keys                   addon.Keys

	once     sync.Once
	packs    []*pack
	problems []Problem
}

var _ ports.AddOns = (*Set)(nil)

type pack struct {
	addon.Manifest
	code []byte

	once    sync.Once
	runtime wazero.Runtime
	module  wazero.CompiledModule
	err     error
}

// Load reads and checks the packs and prepares their code, once. Preparing
// takes seconds, so the app calls it in the background when it starts.
func (s *Set) Load(ctx context.Context) {
	s.once.Do(s.read)
	for _, p := range s.packs {
		_ = p.prepare(ctx)
	}
}

// Problems lists what was left out.
func (s *Set) Problems() []Problem {
	s.once.Do(s.read)
	return s.problems
}

func (s *Set) read() {
	fail := func(file string, err error) { s.problems = append(s.problems, Problem{filepath.Base(file), err}) }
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
	if len(files) == 0 {
		return
	}
	data, err := os.ReadFile(s.Licence)
	if err != nil {
		if errors.Is(err, fs.ErrNotExist) {
			err = errors.New("there is no licence on this computer")
		}
		fail(s.Licence, err)
		return
	}
	computer, _ := os.ReadFile(s.Computer)
	licence, err := addon.ReadLicence(data, strings.TrimSpace(string(computer)), s.Keys)
	if err != nil {
		fail(s.Licence, err)
		return
	}
	newest := map[string]*pack{}
	for _, file := range files {
		contents, err := readPack(file)
		if err != nil {
			fail(file, err)
			continue
		}
		m, err := addon.VerifyFiles(contents, s.Keys)
		if err == nil {
			err = licence.Allows(m)
		}
		if err != nil {
			fail(file, err)
			continue
		}
		// An older version stays in use when the newer one is not covered.
		if old := newest[m.ID]; old == nil || old.Released < m.Released {
			newest[m.ID] = &pack{Manifest: m, code: contents[addon.CodeFile]}
		}
	}
	for _, p := range newest {
		s.packs = append(s.packs, p)
	}
	slices.SortFunc(s.packs, func(a, b *pack) int { return strings.Compare(a.ID, b.ID) })
}

// Close frees the prepared code.
func (s *Set) Close(ctx context.Context) {
	s.once.Do(func() {})
	for _, p := range s.packs {
		p.once.Do(func() { p.err = errors.New("Studiora is closing") })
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
}

type bundlesAnswer struct {
	Bundles []struct {
		Kind    export.Kind       `json:"kind"`
		Root    string            `json:"root"`
		Version string            `json:"version"`
		Files   map[string][]byte `json:"files"`
	} `json:"bundles"`
}

// Bundles implements ports.AddOns.
func (s *Set) Bundles(ctx context.Context, target string, src ports.Source, own []export.Bundle) ([]export.Bundle, []design.Issue) {
	s.once.Do(s.read)
	taken := map[string]bool{}
	for _, b := range own {
		taken[b.Root], taken[b.Name] = true, true
	}
	var out []export.Bundle
	var issues []design.Issue
	for _, p := range s.packs {
		if !p.Runs(addon.HookBundles, target, src.Kind) {
			continue
		}
		added, err := p.bundles(ctx, target, src, taken)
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
	return out, issues
}

func (p *pack) bundles(ctx context.Context, target string, src ports.Source, taken map[string]bool) ([]export.Bundle, error) {
	var answer bundlesAnswer
	err := p.call(ctx, request{Contract: addon.Contract, Hook: addon.HookBundles, Target: target, Kind: src.Kind, Live: src.Live,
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
		mine[b.Root] = true
		out = append(out, export.Bundle{Kind: b.Kind, Root: b.Root, Name: b.Root, Version: b.Version, Files: b.Files})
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
