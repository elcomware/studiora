//go:build live

package live

import (
	"context"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"testing"
	"time"

	"studiora/internal/application/projects"
	"studiora/internal/domain/project"
)

func spy(t *testing.T, dir string) {
	began := time.Now()
	files, _ := filepath.Glob(filepath.Join(dir, ".studiora", "runtime", "drupal", "files", ".sq*"))
	for _, f := range files {
		i, _ := os.Stat(f)
		t.Log("db", f, i.Size(), i.ModTime())
	}
	if out, err := exec.Command("powershell", "-c", "Get-CimInstance Win32_Process -Filter \"Name='node.exe' or Name='cmd.exe'\" | Select ProcessId,ParentProcessId,CommandLine | Format-List").CombinedOutput(); err == nil {
		t.Logf("processes: %.3000s", out)
	}
	url := ""
	for i := 0; i < 240 && url == ""; i++ {
		time.Sleep(500 * time.Millisecond)
		log, _ := os.ReadFile(project.Layout{Root: dir}.RuntimeLog("drupal"))
		if m := regexp.MustCompile(`Ready!.*(http://127.0.0.1:\d+)`).FindSubmatch(log); m != nil {
			url = string(m[1])
		}
	}
	t.Log("spy: ready", url, time.Since(began))
	for _, p := range []string{"/core/misc/druplicon.png", "/user/password", "/user/password", "/"} {
		c := http.Client{Timeout: 70 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
		b := time.Now()
		resp, err := c.Get(url + p)
		if err != nil {
			t.Log("spy:", p, err, time.Since(b))
			continue
		}
		body, _ := io.ReadAll(resp.Body)
		resp.Body.Close()
		if p == "/core/misc/druplicon.png" {
			body = nil
		}
		t.Logf("spy: %s %d %v after %s: %.2500s", p, resp.StatusCode, resp.Header, time.Since(b), body)
	}
	log, _ := os.ReadFile(project.Layout{Root: dir}.RuntimeLog("drupal"))
	if len(log) > 3000 {
		log = log[len(log)-3000:]
	}
	t.Logf("spy: log %s", log)
}

func TestSpy(t *testing.T) {
	ctx := context.Background()
	e := setupDrupal(t)
	sum, err := e.ps.Create(ctx, projects.CreateRequest{Kind: project.KindSite, Name: "Spy Drupal", Target: "drupal", StarterID: "simple", ParentDir: e.tmp})
	if err != nil {
		t.Fatal(err)
	}
	site, err := e.ss.StartLive(ctx, sum.Dir)
	if err != nil {
		t.Fatal(err)
	}
	a := visitor(t)
	c, _ := a(site.URL + "/about")
	t.Log(c)
	if err := e.ss.StopLive(ctx, sum.Dir); err != nil {
		t.Fatal(err)
	}
	done := make(chan bool)
	go func() { spy(t, sum.Dir); close(done) }()
	b := time.Now()
	_, err = e.ss.StartLive(ctx, sum.Dir)
	t.Log("second start", time.Since(b), err != nil)
	<-done
}
