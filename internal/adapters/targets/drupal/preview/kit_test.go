package preview

import (
	"archive/tar"
	"bytes"
	"compress/gzip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"studiora/internal/adapters/targets/drupal"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func archive(t *testing.T, files map[string]string) []byte {
	t.Helper()
	var b bytes.Buffer
	zw := gzip.NewWriter(&b)
	tw := tar.NewWriter(zw)
	for name, text := range files {
		if err := tw.WriteHeader(&tar.Header{Name: name, Typeflag: tar.TypeReg, Mode: 0o644, Size: int64(len(text))}); err != nil {
			t.Fatal(err)
		}
		_, _ = io.WriteString(tw, text)
	}
	_ = tw.WriteHeader(&tar.Header{Name: "drupal-1/vendor/bin/link", Typeflag: tar.TypeSymlink, Linkname: "/etc/passwd"})
	if err := tw.Close(); err != nil {
		t.Fatal(err)
	}
	if err := zw.Close(); err != nil {
		t.Fatal(err)
	}
	return b.Bytes()
}

var drupalFiles = map[string]string{
	"drupal-1/index.php":                        "<?php index",
	"drupal-1/autoload.php":                     "<?php autoload",
	"drupal-1/vendor/a/a.php":                   `<?php $f = new \Fiber(1); PHP_SAPI;`,
	"drupal-1/core/lib/Renderer.php":            `<?php $f = new \Fiber(fn() => 1); if (\Fiber::getCurrent()) {} if (PHP_SAPI === 'cli' || \php_sapi_name() == "x") {}`,
	"drupal-1/core/modules/node/tests/Test.php": "<?php test",
	"drupal-1/core/misc/a.js":                   "PHP_SAPI",
}

// testKit serves files as Drupal 1.
func testKit(t *testing.T, files map[string]string) (*Kit, *atomic.Int32) {
	t.Helper()
	data := archive(t, files)
	var asked atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		asked.Add(1)
		_, _ = w.Write(data)
	}))
	t.Cleanup(server.Close)
	site := t.TempDir()
	source, err := Site()
	if err != nil {
		t.Fatal(err)
	}
	if err := os.CopyFS(site, source); err != nil {
		t.Fatal(err)
	}
	sum := sha256.Sum256(data)
	return &Kit{CacheDir: filepath.Join(t.TempDir(), "drupal"), SiteDir: site,
		known: map[string]release{"1": {url: server.URL, sha256: hex.EncodeToString(sum[:]), bytes: int64(len(data))}}}, &asked
}

func testSpec(t *testing.T, kind project.Kind) ports.SiteSpec {
	root := t.TempDir()
	l := project.Layout{Root: root}
	return ports.SiteSpec{ProjectID: "p", Name: "Kiln & Clay", Slug: "kiln-clay", Kind: kind, Layout: l,
		BuildDir: l.Build("drupal"), Pins: map[string]string{"drupal": "1", "php": "8.4"}}
}

func read(t *testing.T, elem ...string) string {
	t.Helper()
	data, err := os.ReadFile(filepath.Join(elem...))
	if err != nil {
		t.Fatal(err)
	}
	return string(data)
}

func TestPrepareDownloadsDrupalOnceForAllProjects(t *testing.T) {
	k, asked := testKit(t, drupalFiles)
	one, two := testSpec(t, project.KindSite), testSpec(t, project.KindTheme)
	if k.Ready(one) {
		t.Fatal("ready before the download")
	}
	// What a stopped download leaves is cleared away.
	if err := os.MkdirAll(filepath.Join(k.CacheDir, ".drupal-left"), 0o755); err != nil {
		t.Fatal(err)
	}
	var log bytes.Buffer
	for _, spec := range []ports.SiteSpec{one, two, one} {
		if err := k.Prepare(t.Context(), spec, &log); err != nil {
			t.Fatal(err)
		}
	}
	if asked.Load() != 1 || !k.Ready(one) || !strings.Contains(log.String(), "bytes of Drupal") {
		t.Fatalf("%d downloads, ready %v, log %q", asked.Load(), k.Ready(one), log.String())
	}
	core := k.coreDir("1")
	if got := read(t, core, "core/lib/Renderer.php"); got !=
		`<?php $f = new \StudioraFiber(fn() => 1); if (\Fiber::getCurrent()) {} if (\STUDIORA_SAPI === 'cli' || \STUDIORA_SAPI == "x") {}` {
		t.Errorf("Drupal's code was not adapted: %s", got)
	}
	if read(t, core, "vendor/a/a.php") != drupalFiles["drupal-1/vendor/a/a.php"] || read(t, core, "core/misc/a.js") != "PHP_SAPI" {
		t.Error("files that need no change were changed")
	}
	for _, name := range []string{"core/modules/node/tests", "vendor/bin"} {
		if _, err := os.Lstat(filepath.Join(core, name)); err == nil {
			t.Errorf("%s was unpacked", name)
		}
	}
	entries, err := os.ReadDir(k.CacheDir)
	if err != nil || len(entries) != 1 {
		t.Errorf("the cache holds %v (%v), want one Drupal", entries, err)
	}
}

func TestPrepareWritesTheProjectsState(t *testing.T) {
	k, _ := testKit(t, drupalFiles)
	spec := testSpec(t, project.KindSite)
	if err := k.Prepare(t.Context(), spec, io.Discard); err != nil {
		t.Fatal(err)
	}
	dir := spec.Layout.RuntimeState("drupal")
	if got := read(t, dir, "preview.json"); got != `{"name":"Kiln \u0026 Clay","module":"studiora_kiln_clay_content"}` {
		t.Errorf("preview.json = %s", got)
	}
	if !strings.Contains(read(t, dir, "settings.php"), "test_mail_collector") {
		t.Error("the preview could send mail")
	}
	salt := read(t, dir, "salt")
	if len(salt) < 40 || !k.New(spec) {
		t.Errorf("salt %q, new %v", salt, k.New(spec))
	}
	if err := os.WriteFile(filepath.Join(dir, "installed"), nil, 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "open"), nil, 0o644); err != nil {
		t.Fatal(err)
	}
	if err := k.Prepare(t.Context(), spec, io.Discard); err != nil || read(t, dir, "salt") != salt || k.New(spec) {
		t.Errorf("a later start changed the state (%v)", err)
	}
	if _, err := os.Stat(filepath.Join(dir, "open")); err == nil {
		t.Error("a start must close the site until Drupal is ready")
	}
}

func TestPrepareRefusesADifferentFile(t *testing.T) {
	canceled, cancel := context.WithCancel(context.Background())
	cancel()
	for name, c := range map[string]struct {
		ctx    context.Context
		change func(*release)
		want   string
	}{
		"other contents": {t.Context(), func(r *release) { r.sha256 = strings.Repeat("0", 64) }, "not the one"},
		"longer":         {t.Context(), func(r *release) { r.bytes-- }, "not the one"},
		"no server":      {t.Context(), func(r *release) { r.url = "http://127.0.0.1:1/" }, "internet connection"},
		"canceled":       {canceled, func(*release) {}, "canceled"},
	} {
		k, _ := testKit(t, drupalFiles)
		r := k.known["1"]
		c.change(&r)
		k.known["1"] = r
		spec := testSpec(t, project.KindSite)
		if err := k.Prepare(c.ctx, spec, io.Discard); err == nil || !strings.Contains(err.Error(), c.want) {
			t.Errorf("%s: %v, want %q", name, err, c.want)
		}
		left, _ := os.ReadDir(k.CacheDir)
		if k.Ready(spec) || len(left) != 0 {
			t.Errorf("%s: left %v", name, left)
		}
	}
	k, _ := testKit(t, drupalFiles)
	spec := testSpec(t, project.KindSite)
	spec.Pins["drupal"] = "9.9"
	if err := k.Prepare(t.Context(), spec, io.Discard); err == nil || !strings.Contains(err.Error(), "9.9") {
		t.Errorf("unknown version: %v", err)
	}
}

func TestUnpackStaysInItsFolder(t *testing.T) {
	k, _ := testKit(t, map[string]string{"drupal-1/../../escaped.php": "x", "drupal-1/index.php": "ok"})
	if err := k.Prepare(t.Context(), testSpec(t, project.KindSite), io.Discard); err != nil && !strings.Contains(err.Error(), "unpack") {
		t.Fatal(err)
	}
	for _, dir := range []string{k.CacheDir, filepath.Dir(k.CacheDir)} {
		if _, err := os.Stat(filepath.Join(dir, "escaped.php")); err == nil {
			t.Error("a file was written outside the copy")
		}
	}
}

func TestArgsMountTheProjectIntoDrupal(t *testing.T) {
	k, _ := testKit(t, drupalFiles)
	spec := testSpec(t, project.KindSite)
	if err := k.Prepare(t.Context(), spec, io.Discard); err != nil {
		t.Fatal(err)
	}
	args := k.Args(spec, 9400, "/p/bp.json")
	core, state := k.coreDir("1"), spec.Layout.RuntimeState("drupal")
	var guests []string
	for _, m := range k.mounts(spec) {
		if _, inside := strings.CutPrefix(m.Host, spec.BuildDir); !inside {
			if _, err := os.Stat(m.Host); err != nil {
				t.Errorf("mounts a missing folder: %v", err)
			}
		}
		guests = append(guests, m.Host+" "+m.Guest)
	}
	for _, want := range []string{
		core + "/core /wordpress/core", core + "/index.php /wordpress/index.php", state + " /wordpress/sites/default",
		spec.BuildDir + "/studiora_kiln_clay /wordpress/themes/studiora_kiln_clay",
		spec.BuildDir + "/studiora_kiln_clay_content /wordpress/modules/studiora_kiln_clay_content",
		spec.BuildDir + "/version /studiora-build",
	} {
		host, guest, _ := strings.Cut(want, " ")
		if !slices.Contains(guests, filepath.FromSlash(host)+" "+guest) {
			t.Errorf("no mount %s in %v", want, guests)
		}
	}
	for _, want := range []string{"--port=9400", "--php=8.4", "--blueprint=/p/bp.json", "--workers=1", "--wordpress-install-mode=do-not-attempt-installing"} {
		if !slices.Contains(args, want) {
			t.Errorf("no %s in %v", want, args)
		}
	}
	if slices.ContainsFunc(args, func(a string) bool { return strings.HasPrefix(a, "--wp") }) {
		t.Error("asks for WordPress")
	}
	for _, folder := range k.Binds() {
		if _, err := os.Stat(folder); err != nil {
			t.Errorf("Docker would not find %s", folder)
		}
	}
}

func TestNewProjectsUseAKnownDrupal(t *testing.T) {
	r, ok := releases[drupal.DefaultPins["drupal"]]
	if !ok || !strings.HasPrefix(r.url, "https://ftp.drupal.org/") || len(r.sha256) != 64 || r.bytes == 0 {
		t.Fatalf("the preview cannot download Drupal %s: %+v", drupal.DefaultPins["drupal"], r)
	}
}

func TestSiteCarriesThePreviewsOwnCode(t *testing.T) {
	site, err := Site()
	if err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"boot.php", "settings.php", "stand-ins.php", "module/studiora_preview.info.yml", "module/src/Sync.php", "module/src/Requests.php"} {
		if data, err := fs.ReadFile(site, name); err != nil || len(data) == 0 {
			t.Errorf("%s: %v", name, err)
		}
	}
}

func TestPrepareGivesUpOnASilentConnection(t *testing.T) {
	was := patience
	patience = 50 * time.Millisecond
	defer func() { patience = was }()
	done := make(chan struct{})
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Write([]byte("a little"))
		w.(http.Flusher).Flush()
		<-done
	}))
	defer server.Close()
	defer close(done)
	err := download(t.Context(), release{url: server.URL, bytes: 1000}, io.Discard, io.Discard)
	if !errors.Is(err, errSilent) {
		t.Fatalf("a silent connection must end with an explanation, got %v", err)
	}
}
