package playground

import (
	"bytes"
	"context"
	"crypto/sha256"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/cookiejar"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"

	"studiora/internal/ports"
)

// ReadyLine is what the CLI prints once WordPress is installed and the
// blueprint has run (checked against DefaultPackage).
const ReadyLine = "Ready! WordPress is running"

const (
	startupSilenceLimit = 3 * time.Minute
	startupHardLimit    = 20 * time.Minute
)

const (
	npmFetchPrefix  = "npm http fetch "
	playgroundTitle = "WordPress Playground CLI"
)

// lineWatcher reports readiness and which tool is still starting,
// across write boundaries.
type lineWatcher struct {
	needle []byte
	mu     sync.Mutex
	carry  []byte
	seen   bool
	npm    bool
	server bool
	last   time.Time
}

func (w *lineWatcher) Write(p []byte) (int, error) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if len(p) != 0 {
		w.last = time.Now()
	}
	if !w.seen {
		buf := append(w.carry, p...)
		w.seen = bytes.Contains(buf, w.needle)
		w.npm = w.npm || bytes.Contains(buf, []byte(npmFetchPrefix))
		w.server = w.server || bytes.Contains(buf, []byte(playgroundTitle))
		if keep := max(len(w.needle), len(npmFetchPrefix), len(playgroundTitle)) - 1; len(buf) > keep {
			buf = buf[len(buf)-keep:]
		}
		w.carry = append([]byte(nil), buf...)
	}
	return len(p), nil
}

func (w *lineWatcher) LastOutput() time.Time {
	w.mu.Lock()
	defer w.mu.Unlock()
	return w.last
}

func (w *lineWatcher) RecordProgress() {
	w.mu.Lock()
	defer w.mu.Unlock()
	w.last = time.Now()
}

func (w *lineWatcher) NpmPreparing() bool {
	w.mu.Lock()
	defer w.mu.Unlock()
	return w.npm && !w.server && !w.seen
}

func (w *lineWatcher) Seen() bool {
	w.mu.Lock()
	defer w.mu.Unlock()
	return w.seen
}

// ErrNodeMissing is returned by Check when neither Node.js 24.18+ nor
// Docker is available.
var ErrNodeMissing = errors.New("the live preview needs Node.js 24.18 or newer, or Docker")

// Process is a started runtime process. The real implementation wraps
// os/exec; tests substitute a fake.
type Process interface {
	// Wait blocks until the process exits.
	Wait() error
	// Terminate asks the whole process tree to stop, then kills it after grace.
	Terminate(grace time.Duration) error
}

// Launcher starts a process. log receives stdout and stderr.
type Launcher func(name string, args []string, dir string, log io.Writer) (Process, error)

// Runtime implements ports.SiteRuntime.
type Runtime struct {
	Npx          string        // default "npx"
	Node         string        // default "node"
	Package      string        // default DefaultPackage
	ReadyTimeout time.Duration // optional shorter hard limit, default 20m
	Launch       Launcher      // default execLauncher
	// Ready reports whether a site answers; default polls HTTP.
	Ready func(ctx context.Context, url string) bool
	// NodeVersion returns `node --version`; default runs it.
	NodeVersion func(ctx context.Context) (string, error)
	// Engine forces node or docker; empty picks node when a new enough
	// Node.js is installed, otherwise docker.
	Engine Engine
	Docker string // default "docker"
	Image  string // default DefaultImage
	// CacheDir keeps npm and WordPress downloads between Docker runs.
	CacheDir string
	// DockerCheck reports whether Docker answers; default runs it.
	DockerCheck func(ctx context.Context) error

	// Kit is the CMS to run; none runs WordPress.
	Kit Kit

	// CompanionDir is the host folder of the Studiora companion plugin,
	// mounted into every site. Empty skips it.
	CompanionDir string

	nodeDirs       func() []string // default thisHost().nodeDirs
	mu             sync.Mutex
	sites          map[string]*site
	prepared       map[previewCacheKey]bool
	stopGeneration uint64
}

type site struct {
	state ports.Site
	proc  Process
	done  chan struct{}
}

var _ ports.SiteRuntime = (*Runtime)(nil)

func (r *Runtime) defaults() {
	if r.nodeDirs == nil {
		r.nodeDirs = thisHost().nodeDirs
	}
	// A caller that names its own commands gets exactly those.
	search := r.Npx == "" && r.Node == ""
	if r.Npx == "" {
		r.Npx = "npx"
	}
	if r.Node == "" {
		r.Node = "node"
	}
	if r.Package == "" {
		r.Package = DefaultPackage
	}
	if r.ReadyTimeout <= 0 || r.ReadyTimeout > startupHardLimit {
		r.ReadyTimeout = startupHardLimit
	}
	if r.Launch == nil {
		r.Launch = execLauncher
	}
	if r.Ready == nil {
		probe := r.kit().Probe()
		r.Ready = func(ctx context.Context, url string) bool { return httpReady(ctx, url+probe) }
	}
	if r.NodeVersion == nil {
		version := func(ctx context.Context, node string) (string, error) {
			// A broken shim must not hold up the search.
			ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
			defer cancel()
			out, err := toolCommand(ctx, node, "--version").Output()
			return strings.TrimSpace(string(out)), err
		}
		r.NodeVersion = func(ctx context.Context) (string, error) {
			if !search {
				return version(ctx, r.Node)
			}
			out, node, npx, err := findNode(ctx, r.nodeDirs(), version)
			r.mu.Lock()
			r.Node, r.Npx = node, npx
			r.mu.Unlock()
			return out, err
		}
	}
	if r.sites == nil {
		r.sites = map[string]*site{}
	}
	if r.Docker == "" {
		r.Docker = findDocker(thisHost().dockerDirs())
	}
	if r.Image == "" {
		r.Image = DefaultImage
	}
	if r.DockerCheck == nil {
		r.DockerCheck = func(ctx context.Context) error {
			if !thisHost().dockerRuns() {
				return errDockerPaths
			}
			return dockerAvailable(ctx, r.Docker)
		}
	}
}

// Check picks the engine: Node.js on the host when it is new enough,
// otherwise Docker. It fails only when neither works.
func (r *Runtime) Check(ctx context.Context) error {
	_, err := r.engine(ctx)
	return err
}

type previewCacheKey struct {
	engine Engine
	pin    string
	pkg    string
	image  string
}

func (r *Runtime) previewKey(engine Engine, pin string) previewCacheKey {
	return previewCacheKey{engine, pin, r.Package, r.Image}
}

// Preflight is conservative: an archive by itself doesn't prove the engine
// can also start from local tooling. Only a successful start with the same
// engine and version in this app session proves the runtime was prepared.
func (r *Runtime) Preflight(ctx context.Context, spec ports.SiteSpec) (ports.LivePreparation, error) {
	engine, err := r.engine(ctx)
	if err != nil {
		if ctx.Err() != nil {
			return ports.LivePreparation{}, ctx.Err()
		}
		r.mu.Lock()
		forced := r.Engine
		r.mu.Unlock()
		var tools []string
		if forced != EngineDocker {
			tools = append(tools, fmt.Sprintf("Node.js %d.%d.%d+", MinNode[0], MinNode[1], MinNode[2]))
		}
		if forced == EngineDocker || forced == "" && thisHost().dockerRuns() {
			tools = append(tools, "Docker")
		}
		return ports.LivePreparation{}, &ports.LiveProblem{Code: ports.LiveRuntimeRequired, Err: err, Tools: tools}
	}
	pin := spec.Pins["wordpress"]
	r.mu.Lock()
	proven := r.prepared[r.previewKey(engine, pin)]
	r.mu.Unlock()
	archive, legacy := r.archivePaths(engine, pin)
	if proven && r.kit().Ready(spec) {
		// Aliases use the engine's resolver and do not have a predictable
		// URL-cache path. A successful start is the best local evidence.
		if archive == "" && pinnedReleaseURL(pin) == "" {
			return ports.LivePreparation{}, nil
		}
		for _, path := range append([]string{archive}, legacy...) {
			if path != "" && completeArchive(path) {
				return ports.LivePreparation{}, nil
			}
		}
	}
	return ports.LivePreparation{Kind: "download"}, nil
}

func completeArchive(path string) bool {
	info, err := os.Lstat(path)
	return err == nil && info.Mode().IsRegular() && info.Size() > 0
}

func (r *Runtime) engine(ctx context.Context) (Engine, error) {
	r.mu.Lock()
	r.defaults()
	forced := r.Engine
	r.mu.Unlock()
	var nodeErr error
	if forced == "" || forced == EngineNode {
		out, err := r.NodeVersion(ctx)
		v, ok := ParseNodeVersion(out)
		switch {
		case err != nil:
			nodeErr = fmt.Errorf("node not found: %v", err)
		case !ok || !AtLeast(v, MinNode):
			nodeErr = fmt.Errorf("found node %q", out)
		default:
			return EngineNode, nil
		}
		if forced == EngineNode {
			return "", fmt.Errorf("%w (%v)", ErrNodeMissing, nodeErr)
		}
	}
	if err := r.DockerCheck(ctx); err != nil {
		if nodeErr != nil {
			return "", fmt.Errorf("%w (%v; %v)", ErrNodeMissing, nodeErr, err)
		}
		return "", fmt.Errorf("%w (%v)", ErrNodeMissing, err)
	}
	return EngineDocker, nil
}

// Start boots a project's site and waits until it answers HTTP.
func (r *Runtime) Start(ctx context.Context, spec ports.SiteSpec) (ports.Site, error) {
	r.mu.Lock()
	r.defaults()
	if s, ok := r.sites[spec.ProjectID]; ok && s.state.State != ports.SiteFailed && s.state.State != ports.SiteStopped {
		state := s.state
		r.mu.Unlock()
		return state, nil // already running or starting: one site per project
	}
	generation := r.stopGeneration
	r.mu.Unlock()

	port := spec.Port
	if port != 0 {
		// Fail before downloading or booting anything.
		ln, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", port))
		if err != nil {
			return ports.Site{}, fmt.Errorf("port %d is already in use by another program; stop it or let Studiora pick a free port", port)
		}
		ln.Close()
	}
	if port == 0 {
		var err error
		if port, err = freePort(); err != nil {
			return ports.Site{}, err
		}
	}
	l, kit := spec.Layout, r.kit()
	target := kit.Target()
	state := l.RuntimeState(target)
	firstBoot := kit.New(spec)
	bp, err := kit.Blueprint(spec)
	if err != nil {
		return ports.Site{}, err
	}
	for _, dir := range []string{l.Logs(), state} {
		if err := os.MkdirAll(dir, 0o755); err != nil {
			return ports.Site{}, err
		}
	}
	bpPath := blueprintPath(l, target)
	if err := os.WriteFile(bpPath, bp, 0o644); err != nil {
		return ports.Site{}, err
	}
	logFile, err := os.Create(l.RuntimeLog(target))
	if err != nil {
		return ports.Site{}, err
	}
	engine, err := r.engine(ctx)
	if err != nil {
		logFile.Close()
		return ports.Site{}, err
	}
	tail := &tailBuffer{max: 4096}
	booted := &lineWatcher{needle: []byte(ReadyLine), last: time.Now()}
	rawLog := io.MultiWriter(logFile, tail)
	logW := io.MultiWriter(rawLog, booted)
	readyCtx, cancel := context.WithTimeout(ctx, r.ReadyTimeout)
	defer cancel()
	if err := kit.Prepare(readyCtx, spec, rawLog); err != nil {
		logFile.Close()
		if ctx.Err() != nil {
			return ports.Site{}, fmt.Errorf("Live preview startup canceled: %w", ctx.Err())
		}
		return ports.Site{}, fmt.Errorf("Prepare %s for the live preview: %w", kit.Name(), err)
	}
	download := r.watchArchive(engine, spec.Pins["wordpress"])
	unlockArchive, err := download.lock(readyCtx)
	if err != nil {
		logFile.Close()
		return ports.Site{}, fmt.Errorf("Wait for the WordPress archive download: %w", err)
	}
	booted.RecordProgress()
	npm := r.watchNpmTransfer(engine, l.Root)
	args := append(npxArgs(r.Package), kit.Args(spec, port, bpPath)...)
	// Register the launch under the same lock that StopAll uses for its
	// snapshot. It can invalidate starts that were waiting on an archive.
	r.mu.Lock()
	if generation != r.stopGeneration || readyCtx.Err() != nil {
		r.mu.Unlock()
		unlockArchive()
		logFile.Close()
		return ports.Site{}, fmt.Errorf("Live preview startup canceled: %w", context.Canceled)
	}
	if active := r.sites[spec.ProjectID]; active != nil && active.state.State != ports.SiteFailed && active.state.State != ports.SiteStopped {
		state := active.state
		r.mu.Unlock()
		unlockArchive()
		logFile.Close()
		return state, nil
	}
	var proc Process
	if engine == EngineDocker {
		binds := append([]string{l.Internal()}, kit.Binds()...)
		fmt.Fprintf(logW, "studiora: running Playground in Docker (%s)\n", r.Image)
		proc, err = r.launchDocker(ContainerName(spec.ProjectID), args, binds, l.Root, logW)
	} else {
		proc, err = r.Launch(r.Npx, args, l.Root, logW)
	}
	if err != nil {
		r.mu.Unlock()
		unlockArchive()
		logFile.Close()
		return ports.Site{}, fmt.Errorf("start Playground: %w", err)
	}
	s := &site{
		state: ports.Site{ProjectID: spec.ProjectID, Target: target, State: ports.SiteStarting, URL: SiteURL(port), AdminURL: SiteURL(port) + kit.Admin()},
		proc:  proc,
		done:  make(chan struct{}),
	}
	r.sites[spec.ProjectID] = s
	r.mu.Unlock()

	var exitErr error
	go func() {
		exitErr = proc.Wait()
		unlockArchive()
		logFile.Close()
		r.mu.Lock()
		if s.state.State != ports.SiteFailed {
			s.state.State = ports.SiteStopped
		}
		r.mu.Unlock()
		close(s.done)
	}()

	tick := time.NewTicker(500 * time.Millisecond)
	defer tick.Stop()
	for {
		select {
		case <-s.done:
			log := tail.String()
			if exitErr != nil && !booted.Seen() && networkDownloadFailure.MatchString(log) {
				if firstBoot {
					return r.fail(s, fmt.Errorf("The first live preview needs an internet connection to download %s and its runtime. Connect and try again: %s", kit.Name(), log))
				}
				return r.fail(s, fmt.Errorf("Live preview needs an internet connection to download missing runtime files. Connect and try again: %s", log))
			}
			return r.fail(s, fmt.Errorf("Playground exited before the site was ready (%v): %s", exitErr, log))
		default:
		}
		if readyCtx.Err() != nil {
			log := tail.String()
			_ = proc.Terminate(5 * time.Second)
			if ctx.Err() != nil {
				return r.fail(s, fmt.Errorf("Live preview startup canceled: %s", log))
			}
			return r.fail(s, fmt.Errorf("Live preview did not become ready within %s: %s", r.ReadyTimeout, log))
		}
		if download.record(rawLog) {
			booted.RecordProgress()
		}
		if booted.NpmPreparing() && npm.record(rawLog) {
			booted.RecordProgress()
		}
		if time.Since(booted.LastOutput()) >= startupSilenceLimit {
			log := tail.String()
			_ = proc.Terminate(5 * time.Second)
			return r.fail(s, fmt.Errorf("Live preview produced no startup output for 3 minutes: %s", log))
		}
		// The server answers HTTP while the blueprint still runs, so wait
		// for the CLI's ready line too: before it, the theme may not be
		// active yet. The HTTP check also waits for a real PHP response.
		if booted.Seen() {
			probeCtx, cancelProbe := context.WithDeadline(readyCtx, booted.LastOutput().Add(startupSilenceLimit))
			ready := r.Ready(probeCtx, s.state.URL) && probeCtx.Err() == nil
			cancelProbe()
			r.mu.Lock()
			if ready && s.state.State == ports.SiteStarting {
				s.state.State = ports.SiteRunning
				if r.prepared == nil {
					r.prepared = make(map[previewCacheKey]bool)
				}
				r.prepared[r.previewKey(engine, spec.Pins["wordpress"])] = true
				st := s.state
				r.mu.Unlock()
				unlockArchive()
				return st, nil
			}
			r.mu.Unlock()
		}
		select {
		case <-s.done:
		case <-readyCtx.Done():
		case <-tick.C:
		}
	}
}

// npm and Node print these transport errors on exit. A generic fetch error
// alone could also be an HTTP or configuration failure.
var networkDownloadFailure = regexp.MustCompile(`(?im)^[\t ]*(?:npm (?:error|ERR!) code|Error: (?:caused by: )?(?:getaddrinfo|connect)) (?:EAI_AGAIN|ENOTFOUND|ENETUNREACH|EHOSTUNREACH|ECONNREFUSED)\b`)

type archiveDownload struct {
	path  string
	bytes int64
}

// The CLI uses a single partial path for a given URL. A second startup in
// this process can reuse a completed ZIP, but must not write the same partial.
var archiveFills sync.Map // partial path -> owner completion channel

func (d archiveDownload) lock(ctx context.Context) (func(), error) {
	for d.path != "" && !exists(strings.TrimSuffix(d.path, ".partial")) {
		done := make(chan struct{})
		active, loaded := archiveFills.LoadOrStore(d.path, done)
		if !loaded {
			return sync.OnceFunc(func() {
				archiveFills.Delete(d.path)
				close(done)
			}), nil
		}
		select {
		case <-active.(chan struct{}):
		case <-ctx.Done():
			return nil, ctx.Err()
		}
	}
	return func() {}, nil
}

func (r *Runtime) archivePaths(engine Engine, pin string) (string, []string) {
	url := pinnedReleaseURL(pin)
	if url == "" {
		return "", nil
	}
	var cache string
	if engine == EngineDocker {
		cache = dockerCoreCache(r.CacheDir)
	} else if home, err := os.UserHomeDir(); err == nil {
		cache = filepath.Join(home, ".wordpress-playground")
	}
	if cache == "" {
		return "", nil
	}
	// Playground 3.1.68 caches direct URLs by SHA-256 and appends .partial
	// until the download completes. Older starts cached the ZIP by version.
	zipPath := filepath.Join(cache, fmt.Sprintf("custom-%x.zip", sha256.Sum256([]byte(url))))
	return zipPath, []string{filepath.Join(cache, pin+".zip"), filepath.Join(cache, fixedReleaseVersion(pin)+".zip")}
}

func (r *Runtime) watchArchive(engine Engine, pin string) archiveDownload {
	zipPath, legacyPaths := r.archivePaths(engine, pin)
	if zipPath == "" {
		return archiveDownload{}
	}
	for _, legacy := range legacyPaths {
		if completeArchive(legacy) && os.Link(legacy, zipPath) == nil {
			break
		}
	}
	download := archiveDownload{path: zipPath + ".partial"}
	if info, err := os.Stat(download.path); err == nil {
		download.bytes = info.Size()
	}
	return download
}

func (d *archiveDownload) record(log io.Writer) bool {
	if d.path == "" {
		return false
	}
	// The CLI hides progress bars on pipes. Log at most one update per
	// poll when real archive bytes arrive, so a slow transfer counts.
	if info, err := os.Stat(d.path); err == nil {
		grew := info.Size() > d.bytes
		d.bytes = info.Size()
		if grew {
			_, err := fmt.Fprintf(log, "studiora: downloaded %d bytes of WordPress\n", d.bytes)
			return err == nil
		}
	}
	return false
}

func (r *Runtime) fail(s *site, err error) (ports.Site, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	s.state.State = ports.SiteFailed
	s.state.Error = err.Error()
	return s.state, err
}

// Stop terminates a project's site and waits for it to exit.
func (r *Runtime) Stop(ctx context.Context, projectID string) error {
	r.mu.Lock()
	s, ok := r.sites[projectID]
	r.mu.Unlock()
	if !ok {
		return nil
	}
	if err := s.proc.Terminate(5 * time.Second); err != nil {
		return err
	}
	select {
	case <-s.done:
	case <-ctx.Done():
		return ctx.Err()
	}
	r.mu.Lock()
	delete(r.sites, projectID)
	r.mu.Unlock()
	return nil
}

// Status returns the last known state of a project's site.
func (r *Runtime) Status(projectID string) ports.Site {
	r.mu.Lock()
	defer r.mu.Unlock()
	if s, ok := r.sites[projectID]; ok {
		return s.state
	}
	return ports.Site{ProjectID: projectID, State: ports.SiteStopped}
}

// StopAll stops every site; used at application shutdown.
func (r *Runtime) StopAll(ctx context.Context) error {
	r.mu.Lock()
	r.stopGeneration++
	ids := make([]string, 0, len(r.sites))
	for id := range r.sites {
		ids = append(ids, id)
	}
	r.mu.Unlock()
	var errs []error
	for _, id := range ids {
		errs = append(errs, r.Stop(ctx, id))
	}
	return errors.Join(errs...)
}

func httpReady(ctx context.Context, url string) bool {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return false
	}
	// Opt the probe out of Playground's automatic login so checking PHP
	// doesn't create a session or write to SQLite. Browsers still auto-login.
	jar, _ := cookiejar.New(nil)
	skipLogin := []*http.Cookie{{Name: "playground_auto_login_already_happened", Value: "1", Path: "/"}}
	jar.SetCookies(req.URL, skipLogin)
	c := http.Client{Jar: jar, Timeout: 15 * time.Second, CheckRedirect: func(next *http.Request, via []*http.Request) error {
		if len(via) > 3 || next.URL.Scheme != req.URL.Scheme || next.URL.Host != req.URL.Host {
			return http.ErrUseLastResponse
		}
		// The CLI's first redirect expires the marker.
		jar.SetCookies(next.URL, skipLogin)
		return nil
	}}
	resp, err := c.Do(req)
	if err != nil {
		return false
	}
	resp.Body.Close()
	// A plugin can intentionally deny the login page. A terminal 4xx is
	// still a PHP response, unlike the initial redirect or a worker error.
	return resp.StatusCode >= 200 && (resp.StatusCode < 300 || resp.StatusCode >= 400 && resp.StatusCode < 500)
}

func freePort() (int, error) {
	l, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return 0, err
	}
	defer l.Close()
	return l.Addr().(*net.TCPAddr).Port, nil
}

func exists(p string) bool {
	_, err := os.Stat(p)
	return err == nil
}

// tailBuffer keeps the last max bytes written, for error messages.
type tailBuffer struct {
	mu  sync.Mutex
	buf bytes.Buffer
	max int
}

func (t *tailBuffer) Write(p []byte) (int, error) {
	t.mu.Lock()
	defer t.mu.Unlock()
	t.buf.Write(p)
	if over := t.buf.Len() - t.max; over > 0 {
		t.buf.Next(over)
	}
	return len(p), nil
}

func (t *tailBuffer) String() string {
	t.mu.Lock()
	defer t.mu.Unlock()
	return strings.TrimSpace(t.buf.String())
}
