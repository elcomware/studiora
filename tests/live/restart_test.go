//go:build live

package live

import (
	"context"
	"strings"
	"testing"
	"time"

	"studiora/internal/application/projects"
	"studiora/internal/domain/project"
)

// A later start finds the database and the shared WordPress of the first.
func TestLivePreviewStartsAgain(t *testing.T) {
	ctx := context.Background()
	e := setup(t)
	sum, err := e.ps.Create(ctx, projects.CreateRequest{Kind: project.KindSite, Name: "Live Again", Target: "wordpress", StarterID: "simple", ParentDir: e.tmp})
	if err != nil {
		t.Fatal(err)
	}
	for start := range 3 {
		began := time.Now()
		site, err := e.ss.StartLive(ctx, sum.Dir)
		if err != nil {
			t.Fatalf("start %d: %v", start+1, err)
		}
		if home := get(t, site.URL+"/"); !strings.Contains(home, "What we do") {
			failWithLog(t, sum.Dir, "front page does not show the home page", home)
		}
		t.Logf("start %d serves the home page after %s", start+1, time.Since(began).Round(100*time.Millisecond))
		if err := e.ss.StopLive(ctx, sum.Dir); err != nil {
			t.Fatal(err)
		}
	}
}
