package studio

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

// TestLargeMediaProfile is opt-in so development tests do not write hundreds
// of megabytes. Run each mode in a fresh process to measure its peak RSS.
func TestLargeMediaProfile(t *testing.T) {
	mode := os.Getenv("STUDIORA_PROFILE_MEDIA")
	if mode == "" {
		t.Skip("set STUDIORA_PROFILE_MEDIA to editor, export or live")
	}
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	layout := project.Layout{Root: dir}
	const total = 478 << 20
	for n := range 10 {
		size := int64(total / 10)
		if n == 9 {
			size += total % 10
		}
		name := fmt.Sprintf("clip-%02d.mp4", n)
		f, err := os.Create(filepath.Join(layout.Assets(), name))
		if err != nil {
			t.Fatal(err)
		}
		statErr, closeErr := f.Truncate(size), f.Close()
		if statErr != nil || closeErr != nil {
			t.Fatalf("sparse fixture: %v, %v", statErr, closeErr)
		}
	}
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	d := *w.Design
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{Type: design.NodeVideo,
		Props: map[string]string{"src": "assets/clip-00.mp4"}})
	saved, err := e.studio.SaveDesign(ctx, dir, d)
	if err != nil {
		t.Fatal(err)
	}
	start := time.Now()
	switch mode {
	case "editor":
		list, err := e.studio.Assets(ctx, dir)
		if err != nil || len(list) != 10 {
			t.Fatalf("asset list: %v, %v", list, err)
		}
		var got int64
		for _, asset := range list {
			got += asset.Size
		}
		frame, err := e.studio.RenderCanvas(ctx, w.Manifest.ID, saved.Design, d.Pages[0].ID, "", "")
		if err != nil || got != total || !strings.Contains(frame.Body, "assets/clip-00.mp4") {
			t.Fatalf("canvas only listed %d bytes, expected %d: %v", got, total, err)
		}
	case "export":
		result, err := e.studio.ExportAs(ctx, dir, "html")
		if err != nil || len(result.Artifacts) != 1 || result.Artifacts[0].Bytes == 0 {
			t.Fatalf("export: %v, %v", result, err)
		}
	case "live":
		if _, err := e.studio.build(ctx, w.Manifest, dir, false, nil); err != nil {
			t.Fatal(err)
		}
		t.Logf("initial managed build: %s", time.Since(start))
		start = time.Now()
		saved.Design.Pages[0].Title = "Warm refresh title"
		if _, err := e.studio.SaveDesign(ctx, dir, saved.Design); err != nil {
			t.Fatal(err)
		}
		if _, err := e.studio.build(ctx, w.Manifest, dir, false, nil); err != nil {
			t.Fatal(err)
		}
		output := filepath.Join(layout.Build("wordpress"), w.Manifest.Slug, "assets", "clip-00.mp4")
		if info, err := os.Stat(output); err != nil || info.Size() != total/10 {
			t.Fatalf("live asset missing or truncated: %v", err)
		}
	default:
		t.Fatalf("unknown media profile: %s", mode)
	}
	elapsed := time.Since(start)
	t.Logf("%s: %s with %d logical media bytes (sparse fixture)", mode, elapsed, total)
	if mode == "live" && os.Getenv("STUDIORA_STRICT_PERF") == "1" && elapsed > 300*time.Millisecond {
		t.Fatalf("warm live build took %s; budget is 300 ms", elapsed)
	}
}
