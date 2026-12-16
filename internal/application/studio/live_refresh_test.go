package studio

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

type refreshStore struct {
	ports.ProjectStore
	writes atomic.Int32
	hook   func(context.Context, int32) error
}

func (s *refreshStore) WriteBuild(ctx context.Context, dir string, files export.Bundle) error {
	n := s.writes.Add(1)
	if err := s.hook(ctx, n); err != nil {
		return err
	}
	return s.ProjectStore.WriteBuild(ctx, dir, files)
}

func waitRefresh(t *testing.T, svc *Service, dir string) ports.Site {
	t.Helper()
	for until := time.Now().Add(3 * time.Second); time.Now().Before(until); time.Sleep(time.Millisecond) {
		site, err := svc.LiveStatus(ctx, dir)
		if err != nil {
			t.Fatal(err)
		}
		if !site.Refreshing {
			return site
		}
	}
	t.Fatal("timed out waiting for the live refresh")
	return ports.Site{}
}

func TestLiveRefreshCoalescesWithoutHoldingAuthoritativeSave(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	entered, unblock := make(chan struct{}), make(chan struct{})
	store := &refreshStore{ProjectStore: e.studio.Store, hook: func(ctx context.Context, n int32) error {
		switch n {
		case 2:
			close(entered)
			select {
			case <-unblock:
				return errors.New("test build output failure")
			case <-ctx.Done():
				return ctx.Err()
			}
		case 3:
			return errors.New("test latest output failure")
		}
		return nil
	}}
	e.studio.Store = store
	t.Cleanup(func() { e.studio.ShutdownLive(ctx) })
	if _, err := e.studio.StartLive(ctx, dir); err != nil {
		t.Fatal(err)
	}
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	d := *w.Design
	// Run save in a goroutine so the test detects a blocking regression.
	done := make(chan error, 1)
	save := func(title string) {
		t.Helper()
		go func() {
			d.Pages[0].Title = title
			res, err := e.studio.SaveDesign(ctx, dir, d)
			if err == nil {
				d = res.Design
			}
			done <- err
		}()
		select {
		case err := <-done:
			if err != nil {
				t.Fatal(err)
			}
		case <-time.After(2 * time.Second):
			t.Fatal("authoritative save blocked on live output")
		}
	}
	save("Refresh one")
	select {
	case <-entered:
	case <-time.After(2 * time.Second):
		t.Fatal("first refresh did not begin")
	}
	for _, title := range []string{"Refresh two", "Refresh three", "Refresh four"} {
		save(title)
	}
	if site, err := e.studio.LiveStatus(ctx, dir); err != nil || !site.Refreshing {
		t.Fatalf("pending refresh not visible: %v, %v", site, err)
	}
	close(unblock)
	if got := waitRefresh(t, e.studio, dir).RefreshError; got != "test latest output failure" {
		t.Fatalf("refresh failure not visible: %q", got)
	}
	if writes := store.writes.Load(); writes != 3 {
		t.Fatalf("expected initial build, first refresh and one coalesced refresh; got %d", writes)
	}
	if disk, err := e.studio.Load(ctx, dir); err != nil || disk.Design.Pages[0].Title != "Refresh four" {
		t.Fatalf("failed live refresh affected persisted design: %v", err)
	}
	save("Refresh final")
	if got := waitRefresh(t, e.studio, dir).RefreshError; got != "" {
		t.Fatalf("retained stale error: %q", got)
	}
	spec := e.rt.started[0]
	raw, err := os.ReadFile(filepath.Join(spec.BuildDir, spec.Slug+"-content", "pages.json"))
	if err != nil || !strings.Contains(string(raw), "Refresh final") {
		t.Fatalf("running site did not catch up: %v, %s", err, raw)
	}
}

func TestStopAndShutdownDrainLivePublishers(t *testing.T) {
	for _, shutdown := range []bool{false, true} {
		name := "stop"
		if shutdown {
			name = "shutdown"
		}
		t.Run(name, func(t *testing.T) {
			e := newEnv()
			dir := e.create(t, project.KindSite, "simple")
			entered, exited := make(chan struct{}), make(chan struct{})
			e.studio.Store = &refreshStore{ProjectStore: e.studio.Store, hook: func(ctx context.Context, n int32) error {
				if n == 1 {
					return nil
				}
				close(entered)
				<-ctx.Done()
				close(exited)
				return ctx.Err()
			}}
			if _, err := e.studio.StartLive(ctx, dir); err != nil {
				t.Fatal(err)
			}
			w, err := e.studio.Load(ctx, dir)
			if err != nil {
				t.Fatal(err)
			}
			if _, err := e.studio.SaveDesign(ctx, dir, *w.Design); err != nil {
				t.Fatal(err)
			}
			select {
			case <-entered:
			case <-time.After(2 * time.Second):
				t.Fatal("refresh did not start")
			}
			stopCtx, cancel := context.WithTimeout(ctx, 2*time.Second)
			defer cancel()
			if shutdown {
				err = e.studio.ShutdownLive(stopCtx)
			} else {
				err = e.studio.StopLive(stopCtx, dir)
			}
			if err != nil {
				t.Fatal(err)
			}
			select {
			case <-exited:
			default:
				t.Fatal("stop returned before the publisher exited")
			}
		})
	}
}

// A save made after initial compilation but before CMS readiness must not
// be missed by a check of SiteRuntime.Status (which may still say stopped).
func TestSaveDuringInitialBuildRefreshesAfterStartup(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	initial, release := make(chan struct{}), make(chan struct{})
	e.studio.Store = &refreshStore{ProjectStore: e.studio.Store, hook: func(ctx context.Context, n int32) error {
		if n != 1 {
			return nil
		}
		close(initial)
		select {
		case <-release:
			return nil
		case <-ctx.Done():
			return ctx.Err()
		}
	}}
	t.Cleanup(func() { e.studio.ShutdownLive(ctx) })
	started := make(chan error, 1)
	go func() {
		_, err := e.studio.StartLive(ctx, dir)
		started <- err
	}()
	select {
	case <-initial:
	case <-time.After(time.Second):
		t.Fatal("initial build did not start")
	}
	site, err := e.studio.LiveStatus(ctx, dir)
	if err != nil || site.State != ports.SiteStarting {
		t.Fatalf("startup is invisible during initial build: %+v, %v", site, err)
	}
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	w.Design.Pages[0].Title = "An edit while booting"
	if _, err := e.studio.SaveDesign(ctx, dir, *w.Design); err != nil {
		t.Fatal(err)
	}
	close(release)
	select {
	case err := <-started:
		if err != nil {
			t.Fatal(err)
		}
	case <-time.After(time.Second):
		t.Fatal("live site did not start")
	}
	waitRefresh(t, e.studio, dir)
	spec := e.rt.started[0]
	raw, err := os.ReadFile(filepath.Join(spec.BuildDir, spec.Slug+"-content", "pages.json"))
	if err != nil || !strings.Contains(string(raw), "An edit while booting") {
		t.Fatalf("edit during start missing: %v, %s", err, raw)
	}
}
