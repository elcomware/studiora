package studio

import (
	"context"
	"errors"

	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

var errLiveTransition = errors.New("Live preview is already starting or stopping")

// A live session owns every build for one project. liveMu only protects its
// bookkeeping; reading, compiling and publishing always happen outside it.
type liveSession struct {
	ctx      context.Context
	cancel   context.CancelFunc
	manifest project.Manifest
	dir      string
	done     chan struct{} // current start/refresh; nil when idle
	booting  bool
	stopping bool
	wanted   int
	attempt  int
	lastErr  string
	plugins  []export.Bundle // of add-ons, from the last build
}

func (s *Service) startSession(ctx context.Context, m project.Manifest, dir string, rt ports.SiteRuntime) (ports.Site, error) {
	s.liveMu.Lock()
	if s.liveClosed {
		s.liveMu.Unlock()
		return ports.Site{}, context.Canceled
	}
	if old := s.liveSessions[m.ID]; old != nil {
		if old.booting || old.stopping {
			s.liveMu.Unlock()
			return ports.Site{}, errLiveTransition
		}
		site := rt.Status(m.ID)
		if site.State == ports.SiteRunning || site.State == ports.SiteStarting {
			s.liveMu.Unlock()
			if old.ctx.Err() != nil {
				return ports.Site{}, errLiveTransition
			}
			return site, nil
		}
		if old.done != nil {
			s.liveMu.Unlock()
			return ports.Site{}, errLiveTransition
		}
		old.cancel()
	}
	liveCtx, cancel := context.WithCancel(context.Background())
	run := &liveSession{ctx: liveCtx, cancel: cancel, manifest: m, dir: dir, booting: true, done: make(chan struct{})}
	if s.liveSessions == nil {
		s.liveSessions = make(map[string]*liveSession)
	}
	s.liveSessions[m.ID] = run
	s.liveMu.Unlock()

	startCtx, cancelStart := context.WithCancel(ctx)
	unlink := context.AfterFunc(liveCtx, cancelStart)
	if liveCtx.Err() != nil {
		cancelStart()
	}
	defer unlink()
	defer cancelStart()
	l := project.Layout{Root: dir}
	var site ports.Site
	plugins, err := s.build(startCtx, m, dir, false, nil)
	if err == nil {
		var switchOn []ports.LivePlugin
		for _, b := range plugins {
			switchOn = append(switchOn, ports.LivePlugin{Root: b.Root, Activate: b.Activate})
		}
		site, err = rt.Start(startCtx, ports.SiteSpec{
			ProjectID: m.ID, Name: m.Name, Slug: m.Slug, Kind: m.Kind,
			Layout: l, BuildDir: l.Build(m.Target), Pins: m.Pins, Plugins: switchOn,
		})
	}

	s.liveMu.Lock()
	defer s.liveMu.Unlock()
	close(run.done)
	run.done = nil
	run.booting = false
	run.plugins = plugins
	if run.stopping || s.liveClosed {
		return ports.Site{}, context.Canceled
	}
	if err != nil {
		run.cancel()
		delete(s.liveSessions, m.ID)
		return ports.Site{}, err
	}
	s.refreshLocked(run)
	site.Refreshing = run.done != nil
	return site, nil
}

// queueLiveRefresh runs only after the authoritative design commit. Revisions
// are monotonic even if concurrent callers reach the queue out of order.
func (s *Service) queueLiveRefresh(id, dir string, revision int) {
	s.liveMu.Lock()
	defer s.liveMu.Unlock()
	run := s.liveSessions[id]
	if run == nil || run.dir != dir || run.stopping || run.ctx.Err() != nil || s.liveClosed || revision <= run.wanted {
		return
	}
	run.wanted = revision
	s.refreshLocked(run)
}

func (s *Service) refreshLocked(run *liveSession) {
	if run.done != nil || run.wanted <= run.attempt {
		return
	}
	run.done = make(chan struct{})
	go s.refresh(run)
}

func (s *Service) refresh(run *liveSession) {
	s.liveMu.Lock()
	defer s.liveMu.Unlock()
	defer func() {
		close(run.done)
		run.done = nil
	}()
	for run.wanted > run.attempt && run.ctx.Err() == nil {
		revision := run.wanted
		earlier := run.plugins
		s.liveMu.Unlock()
		plugins, err := s.build(run.ctx, run.manifest, run.dir, true, earlier)
		s.liveMu.Lock()
		run.attempt = revision
		if err != nil {
			run.lastErr = err.Error()
		} else {
			run.lastErr = ""
			run.plugins = plugins
		}
	}
}

func (s *Service) stopSession(ctx context.Context, m project.Manifest, rt ports.SiteRuntime) error {
	s.liveMu.Lock()
	run := s.liveSessions[m.ID]
	if run == nil {
		// Prevent an untracked/duplicate stop from racing a new start.
		if s.liveSessions == nil {
			s.liveSessions = make(map[string]*liveSession)
		}
		sessionCtx, cancel := context.WithCancel(context.Background())
		run = &liveSession{ctx: sessionCtx, cancel: cancel}
		s.liveSessions[m.ID] = run
	}
	if run.stopping {
		s.liveMu.Unlock()
		return errLiveTransition
	}
	run.stopping = true
	run.cancel()
	done := run.done
	s.liveMu.Unlock()

	err := waitForLiveWork(ctx, done)
	if err == nil {
		err = rt.Stop(ctx, m.ID)
	}
	s.liveMu.Lock()
	defer s.liveMu.Unlock()
	if err != nil {
		run.stopping = false // permit a stop retry, but not another publisher
		return err
	}
	delete(s.liveSessions, m.ID)
	return nil
}

func waitForLiveWork(ctx context.Context, done <-chan struct{}) error {
	if done == nil {
		return nil
	}
	select {
	case <-done:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

// ShutdownLive prevents new publishers and cancels/drains existing ones.
// The composition root stops the CMS processes after this step.
func (s *Service) ShutdownLive(ctx context.Context) error {
	s.liveMu.Lock()
	s.liveClosed = true
	var pending []chan struct{}
	for _, run := range s.liveSessions {
		run.cancel()
		if run.done != nil {
			pending = append(pending, run.done)
		}
	}
	s.liveMu.Unlock()
	for _, done := range pending {
		if err := waitForLiveWork(ctx, done); err != nil {
			return err
		}
	}
	return nil
}
