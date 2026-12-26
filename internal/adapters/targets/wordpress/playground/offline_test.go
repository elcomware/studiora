//go:build offline

package playground

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"studiora/internal/adapters/fsstore"
	"studiora/internal/adapters/pluginfs"
	"studiora/internal/adapters/targets/wordpress"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
	embedded "studiora/starters"
)

const offlineProbeText = "This page was rendered from the offline content bundle."

// Run with wails3 task verify:live-offline.
// Requires a local node:24-slim image. A clean run primes a private cache
// online once. STUDIORA_OFFLINE_CACHE can reuse a previously primed cache.
func TestOfflinePlayground(t *testing.T) {
	docker, err := exec.LookPath("docker")
	if err != nil {
		t.Fatal(err)
	}
	if out, err := exec.CommandContext(t.Context(), docker, "image", "inspect", DefaultImage).CombinedOutput(); err != nil {
		t.Fatalf("offline check needs %s available locally: %v\n%s", DefaultImage, err, out)
	}
	t.Setenv("STUDIORA_OFFLINE_REAL_DOCKER", docker)
	wrapper := filepath.Join(t.TempDir(), "docker-offline")
	if err := os.WriteFile(wrapper, []byte(offlineDocker), 0o700); err != nil {
		t.Fatal(err)
	}
	files, err := wordpress.Companion()
	if err != nil {
		t.Fatal(err)
	}
	companion, err := pluginfs.Extract(files, t.TempDir())
	if err != nil {
		t.Fatal(err)
	}

	t.Run("cold-npm", func(t *testing.T) {
		// WordPress comes first, from the host; the container then has no npm
		// package and no network.
		cache := t.TempDir()
		if err := (&Runtime{CacheDir: cache}).kit().(wordPress).core.ensure(t.Context(), wordpress.DefaultPins["wordpress"], io.Discard); err != nil {
			t.Fatal(err)
		}
		assertOfflineFailure(t, wrapper, cache, companion, "registry.npmjs.org", 45*time.Second)
	})

	cache := os.Getenv("STUDIORA_OFFLINE_CACHE")
	if cache == "" {
		cache = t.TempDir()
		if !t.Run("prime-cache", func(t *testing.T) {
			assertPlaygroundServes(t, docker, docker, cache, companion, "host")
		}) {
			return
		}
	} else {
		cache, err = filepath.Abs(cache)
		if err != nil {
			t.Fatal(err)
		}
		if info, err := os.Stat(cache); err != nil || !info.IsDir() {
			t.Fatalf("STUDIORA_OFFLINE_CACHE must be an existing Playground cache directory: %q (%v)", cache, err)
		}
	}

	t.Run("cold-core", func(t *testing.T) {
		// Studiora downloads WordPress itself, outside the container.
		host := releaseHost
		releaseHost = "http://127.0.0.1:1"
		defer func() { releaseHost = host }()
		empty := t.TempDir()
		_, err := realOfflineRuntime(t, wrapper, empty, companion).Start(t.Context(), offlineProject(t))
		if err == nil || !strings.Contains(err.Error(), "the first live preview needs an internet connection to download WordPress") {
			t.Fatalf("without WordPress and its server: %v", err)
		}
	})

	t.Run("warm-new-project", func(t *testing.T) {
		assertPlaygroundServes(t, docker, wrapper, cache, companion, "none")
	})
}

// Preserve the real Docker arguments, including the unique name Runtime
// stops. A Docker daemon pull would use the host's network, so explicitly
// prohibit it while the offline cases are running.
const offlineDocker = `#!/bin/sh
set -eu
if [ "$1" != run ]; then
  exec "$STUDIORA_OFFLINE_REAL_DOCKER" "$@"
fi
shift
remaining=$#
changed_network=no
while [ "$remaining" -gt 0 ]; do
  arg=$1
  shift
  remaining=$((remaining - 1))
  case "$arg" in
    --network)
      [ "$remaining" -gt 0 ] && [ "$1" = host ] || exit 97
      shift
      remaining=$((remaining - 1))
      arg=--network=none
      changed_network=yes
      ;;
  esac
  set -- "$@" "$arg"
done
[ "$changed_network" = yes ] || exit 97
exec "$STUDIORA_OFFLINE_REAL_DOCKER" run --pull=never "$@"
`

func offlineProject(t *testing.T) ports.SiteSpec {
	t.Helper()
	raw, err := embedded.Designs.ReadFile("designs/blank.json")
	if err != nil {
		t.Fatal(err)
	}
	var doc design.Document
	if err := json.Unmarshal(raw, &doc); err != nil {
		t.Fatal(err)
	}
	const slug = "offline-check"
	doc.Pages = append(doc.Pages, design.Page{
		ID: slug, Slug: slug, Title: "Offline Check", Status: design.PagePublished,
		Nodes: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": offlineProbeText}}},
	})
	layout := project.Layout{Root: t.TempDir()}
	p := ports.SiteSpec{
		ProjectID: "p_offline_" + rand.Text(), Name: "Offline Check", Slug: slug,
		Kind: project.KindSite, Layout: layout, BuildDir: layout.Build(TargetID), Pins: wordpress.DefaultPins,
	}
	bundles, err := (wordpress.Target{}).Compile(ports.Source{Kind: p.Kind, Name: p.Name, Slug: p.Slug, Design: &doc, Live: true})
	if err != nil {
		t.Fatal(err)
	}
	files := make(map[string][]byte)
	for _, bundle := range bundles {
		for name, data := range bundle.Files {
			files[name] = data
		}
	}
	if err := (&fsstore.Store{}).WriteTree(t.Context(), p.BuildDir, files); err != nil {
		t.Fatal(err)
	}
	return p
}

func realOfflineRuntime(t *testing.T, docker, cache, companion string) *Runtime {
	t.Helper()
	rt := &Runtime{Engine: EngineDocker, Docker: docker, CacheDir: cache, CompanionDir: companion}
	t.Cleanup(func() {
		ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
		defer cancel()
		if err := rt.StopAll(ctx); err != nil {
			t.Errorf("stop temporary Playground project: %v", err)
		}
	})
	return rt
}

func assertOfflineFailure(t *testing.T, docker, cache, companion, host string, limit time.Duration) {
	t.Helper()
	spec := offlineProject(t)
	rt := realOfflineRuntime(t, docker, cache, companion)
	ctx, cancel := context.WithTimeout(t.Context(), limit)
	defer cancel()
	start := time.Now()
	_, err := rt.Start(ctx, spec)
	elapsed := time.Since(start).Round(time.Millisecond)
	if err == nil {
		t.Fatal("an offline site with missing downloads unexpectedly started")
	}
	summary, tail, ok := strings.Cut(err.Error(), ": ")
	dnsFailure := strings.Contains(tail, "getaddrinfo EAI_AGAIN "+host) ||
		strings.Contains(tail, "getaddrinfo ENOTFOUND "+host)
	if !strings.HasPrefix(summary, "The first live preview needs an internet connection") || !ok || !dnsFailure {
		t.Fatalf("after %s, missing %s did not explain the offline failure and preserve its raw log tail: %v", elapsed, host, err)
	}
	t.Logf("offline failure in %s (startup guard %s):\n%s", elapsed, limit, err)
}

func assertPlaygroundServes(t *testing.T, docker, launcher, cache, companion, network string) {
	t.Helper()
	spec := offlineProject(t)
	rt := realOfflineRuntime(t, launcher, cache, companion)
	name := ContainerName(spec.ProjectID)
	var lastProbe string
	rt.Ready = func(ctx context.Context, base string) bool {
		probeCtx, cancel := context.WithTimeout(ctx, 15*time.Second)
		defer cancel()
		out, err := exec.CommandContext(probeCtx, docker, "exec", name, "node", "-e", offlineHTTP,
			base+"/"+spec.Slug+"/", offlineProbeText).CombinedOutput()
		lastProbe = strings.TrimSpace(string(out))
		if err != nil && lastProbe == "" {
			lastProbe = err.Error()
		}
		return err == nil
	}
	start := time.Now()
	if _, err := rt.Start(t.Context(), spec); err != nil {
		log, _ := os.ReadFile(spec.Layout.RuntimeLog(TargetID))
		t.Fatalf("Playground did not serve the offline content: %v\nlast HTTP probe: %s\n%s", err, lastProbe, log)
	}
	out, err := exec.CommandContext(t.Context(), docker, "inspect", "--format", "{{.HostConfig.NetworkMode}}", name).CombinedOutput()
	if got := strings.TrimSpace(string(out)); err != nil || got != network {
		t.Fatalf("Playground's network mode is %q, want %q: %v", got, network, err)
	}
	t.Logf("network=%s after %s: %s", network, time.Since(start).Round(time.Millisecond), lastProbe)
}

// Match the real WordPress page after auto-login redirects, retaining test
// cookies inside the isolated loopback. Playground's first synthetic 302
// alone does not prove that PHP is accepting requests.
const offlineHTTP = `
const [url, marker] = process.argv.slice(1);
const origin = new URL(url).origin;
const cookies = new Map();
async function check() {
  let next = url;
  const signal = AbortSignal.timeout(12_000);
  for (let i = 0; i < 8; i++) {
    const response = await fetch(next, {
      redirect: "manual", signal,
      headers: { Cookie: [...cookies.values()].join("; ") },
    });
    for (const raw of response.headers.getSetCookie()) {
      const pair = raw.split(";", 1)[0];
      cookies.set(pair.split("=", 1)[0], pair);
    }
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      const redirect = new URL(location, next);
      if (redirect.origin !== origin) throw new Error("unexpected cross-origin redirect");
      next = redirect.href;
      await response.body?.cancel();
      continue;
    }
    const html = await response.text();
    if (response.status !== 200 || next !== url || !html.includes(marker)) {
      throw new Error("unexpected page: HTTP " + response.status + " at " + next + ", imported marker present: " + html.includes(marker));
    }
    console.log("HTTP 200 at " + next + " renders the imported page");
    return;
  }
  throw new Error("too many redirects");
}
check().catch(error => { console.error(error.message); process.exitCode = 1; });
`
