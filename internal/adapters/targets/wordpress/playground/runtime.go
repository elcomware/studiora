package playground

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"studiora/internal/ports"
)

// ReadyLine is what the CLI prints once WordPress is installed and the
// blueprint has run (checked against DefaultPackage).
const ReadyLine = "Ready! WordPress is running"

// lineWatcher reports whether a byte sequence has appeared in a stream,
// across write boundaries.
type lineWatcher struct {
	needle []byte
	mu     sync.Mutex
	carry  []byte
	seen   bool
}

func (w *lineWatcher) Write(p []byte) (int, error) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if !w.seen {
		buf := append(w.carry, p...)
		w.seen = bytes.Contains(buf, w.needle)
		if keep := len(w.needle) - 1; len(buf) > keep {
			buf = buf[len(buf)-keep:]
		}
		w.carry = append([]byte(nil), buf...)
	}
	return len(p), nil
}

func (w *lineWatcher) Seen() bool {
	w.mu.Lock()
	defer w.mu.Unlock()
	return w.seen
}

// ErrNodeMissing is returned by Check when neither Node.js 24.18+ nor
// Docker is available.
var ErrNodeMissing = errors.New("the WordPress live preview needs Node.js 24.18 or newer, or Docker")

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
	ReadyTimeout time.Duration // default 4m: first boot downloads WordPress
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
	// CacheDir keeps npm downloads between Docker runs.
	CacheDir string
	// DockerCheck reports whether Docker answers; default runs it.
	DockerCheck func(ctx context.Context) error

	// CompanionDir is the host folder of the Studiora companion plugin,
	// mounted into every site. Empty skips it.
	CompanionDir string

	mu    sync.Mutex
	sites map[string]*site
}

type site struct {
	state ports.Site
	proc  Process
	done  chan struct{}
}

var _ ports.SiteRuntime = (*Runtime)(nil)

func (r *Runtime) defaults() {
	if r.Npx == "" {
		r.Npx = "npx"
	}
	if r.Node == "" {
		r.Node = "node"
	}
	if r.Package == "" {
		r.Package = DefaultPackage
	}
	if r.ReadyTimeout == 0 {
		r.ReadyTimeout = 4 * time.Minute
	}
	if r.Launch == nil {
		r.Launch = execLauncher
	}
	if r.Ready == nil {
		r.Ready = httpReady
	}
	if r.NodeVersion == nil {
		r.NodeVersion = func(ctx context.Context) (string, error) {
			out, err := exec.CommandContext(ctx, r.Node, "--version").Output()
			return strings.TrimSpace(string(out)), err
		}
	}
	if r.sites == nil {
		r.sites = map[string]*site{}
	}
	if r.Docker == "" {
		r.Docker = "docker"
	}
	if r.Image == "" {
		r.Image = DefaultImage
	}
	if r.DockerCheck == nil {
		r.DockerCheck = func(ctx context.Context) error { return dockerAvailable(ctx, r.Docker) }
	}
}

// Check picks the engine: Node.js on the host when it is new enough,
// otherwise Docker. It fails only when neither works.
func (r *Runtime) Check(ctx context.Context) error {
	_, err := r.engine(ctx)
	return err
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
		r.mu.Unlock()
		return s.state, nil // already running or starting: one site per project
	}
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
	l := spec.Layout
	state := l.RuntimeState(TargetID)
	firstBoot := !exists(filepath.Join(state, "database", ".ht.sqlite"))
	bp, err := Blueprint(spec, firstBoot)
	if err != nil {
		return ports.Site{}, err
	}
	for _, dir := range []string{l.Logs(), state} {
		if err := os.MkdirAll(dir, 0o755); err != nil {
			return ports.Site{}, err
		}
	}
	bpPath := BlueprintPath(l)
	if err := os.WriteFile(bpPath, bp, 0o644); err != nil {
		return ports.Site{}, err
	}
	logFile, err := os.Create(l.RuntimeLog(TargetID))
	if err != nil {
		return ports.Site{}, err
	}
	tail := &tailBuffer{max: 4096}
	booted := &lineWatcher{needle: []byte(ReadyLine)}
	logW := io.MultiWriter(logFile, tail, booted)

	engine, err := r.engine(ctx)
	if err != nil {
		logFile.Close()
		return ports.Site{}, err
	}
	args := Args(r.Package, spec, Mounts(spec, r.CompanionDir), port, bpPath)
	var proc Process
	if engine == EngineDocker {
		binds := []string{l.Internal()}
		if r.CompanionDir != "" {
			binds = append(binds, r.CompanionDir)
		}
		fmt.Fprintf(logW, "studiora: running Playground in Docker (%s)\n", r.Image)
		proc, err = r.launchDocker(ContainerName(spec.ProjectID), args, binds, l.Root, logW)
	} else {
		proc, err = r.Launch(r.Npx, args, l.Root, logW)
	}
	if err != nil {
		logFile.Close()
		return ports.Site{}, fmt.Errorf("start Playground: %w", err)
	}
	s := &site{
		state: ports.Site{ProjectID: spec.ProjectID, Target: TargetID, State: ports.SiteStarting, URL: SiteURL(port)},
		proc:  proc,
		done:  make(chan struct{}),
	}
	r.mu.Lock()
	r.sites[spec.ProjectID] = s
	r.mu.Unlock()

	var exitErr error
	go func() {
		exitErr = proc.Wait()
		logFile.Close()
		r.mu.Lock()
		if s.state.State != ports.SiteFailed {
			s.state.State = ports.SiteStopped
		}
		r.mu.Unlock()
		close(s.done)
	}()

	readyCtx, cancel := context.WithTimeout(ctx, r.ReadyTimeout)
	defer cancel()
	tick := time.NewTicker(500 * time.Millisecond)
	defer tick.Stop()
	for {
		// The server answers HTTP while the blueprint still runs, so wait
		// for the CLI's ready line too: before it, the theme may not be
		// active yet.
		if booted.Seen() && r.Ready(readyCtx, s.state.URL) {
			r.mu.Lock()
			s.state.State = ports.SiteRunning
			st := s.state
			r.mu.Unlock()
			return st, nil
		}
		select {
		case <-s.done:
			return r.fail(s, fmt.Errorf("Playground exited before the site was ready (%v): %s", exitErr, tail.String()))
		case <-readyCtx.Done():
			_ = proc.Terminate(5 * time.Second)
			return r.fail(s, fmt.Errorf("site did not answer within %s; see %s", r.ReadyTimeout, l.RuntimeLog(TargetID)))
		case <-tick.C:
		}
	}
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
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url+"/wp-login.php", nil)
	if err != nil {
		return false
	}
	c := http.Client{Timeout: 3 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error {
		return http.ErrUseLastResponse
	}}
	resp, err := c.Do(req)
	if err != nil {
		return false
	}
	resp.Body.Close()
	return resp.StatusCode < 500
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
