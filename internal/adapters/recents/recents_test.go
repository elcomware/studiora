package recents

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"testing"
	"time"

	"studiora/internal/ports"
)

func TestTouchDedupesOrdersAndCaps(t *testing.T) {
	ctx := context.Background()
	f := &File{Path: filepath.Join(t.TempDir(), "sub", "recent.json")}
	base := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	for i := 0; i < Max+5; i++ {
		if err := f.Touch(ctx, ports.RecentEntry{Dir: fmt.Sprint("/p", i), OpenedAt: base.Add(time.Duration(i) * time.Hour)}); err != nil {
			t.Fatal(err)
		}
	}
	f.Touch(ctx, ports.RecentEntry{Dir: "/p3", OpenedAt: base.Add(100 * time.Hour)})
	list, _ := f.List(ctx)
	if len(list) != Max || list[0].Dir != "/p3" || list[1].Dir != fmt.Sprint("/p", Max+4) {
		t.Fatalf("unexpected list: %d first=%v", len(list), list[:2])
	}
	if err := f.Forget(ctx, "/p3"); err != nil {
		t.Fatal(err)
	}
	list, _ = f.List(ctx)
	for _, e := range list {
		if e.Dir == "/p3" {
			t.Fatal("forget failed")
		}
	}
}

func TestCorruptFileIsEmptyList(t *testing.T) {
	p := filepath.Join(t.TempDir(), "recent.json")
	os.WriteFile(p, []byte("{nope"), 0o644)
	list, err := (&File{Path: p}).List(context.Background())
	if err != nil || len(list) != 0 {
		t.Fatalf("got %v %v", list, err)
	}
}
