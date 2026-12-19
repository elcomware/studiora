package studio

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io/fs"
	"path/filepath"
	"sync"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

var ErrWriterSession = errors.New("invalid writer session")
var ErrWriterNotApplied = errors.New("writer checkpoint is not on disk")

// WriterStore keeps editor-only data outside project and export files.
type WriterStore interface {
	Put(string, string, design.WriterCheckpoint) error
	Read(string, string) (design.WriterCheckpoint, error)
	List(string) ([]design.WriterCopy, error)
	Clear(string, string, uint64) error
}
type writerSession struct {
	key    string
	anchor design.WriterAnchor
}

// WriterCheckpoints serializes capture and confirmed discard for an active
// native session. A reopened process may review old private copies, but can
// never use an old session id to create or resurrect a checkpoint.
type WriterCheckpoints struct {
	Studio   *Service
	Storage  WriterStore
	mu       sync.Mutex
	sessions map[string]writerSession
}

func (w *WriterCheckpoints) workspace(ctx context.Context, id string) (string, project.Layout, error) {
	if w.Studio == nil || w.Storage == nil {
		return "", project.Layout{}, ErrWriterSession
	}
	dir, ok := w.Studio.Dir(id)
	if !ok {
		return "", project.Layout{}, ErrWriterSession
	}
	absolute, err := filepath.Abs(dir)
	if err != nil {
		return "", project.Layout{}, err
	}
	canonical, err := filepath.EvalSymlinks(absolute)
	if err != nil {
		return "", project.Layout{}, err
	}
	m, err := w.Studio.Store.Load(ctx, canonical)
	if err != nil {
		return "", project.Layout{}, err
	}
	if m.ID != id || !m.Kind.HasDesign() {
		return "", project.Layout{}, ErrWriterSession
	}
	key := sha256.Sum256([]byte(id + "\x00" + canonical))
	return hex.EncodeToString(key[:]), project.Layout{Root: canonical}, nil
}

func (w *WriterCheckpoints) Begin(ctx context.Context, id, path string, revision int, original design.Node) (string, error) {
	key, location, err := w.workspace(ctx, id)
	if err != nil {
		return "", err
	}
	doc, err := w.Studio.Designs.LoadDesign(ctx, location)
	if err != nil {
		return "", err
	}
	anchor, err := doc.WriterAnchor(path)
	if err != nil {
		return "", err
	}
	if !anchor.MatchesSource(revision, original) {
		return "", ErrWriterSession
	}
	token := rand.Text()
	w.mu.Lock()
	defer w.mu.Unlock()
	if w.sessions == nil {
		w.sessions = make(map[string]writerSession)
	}
	w.sessions[token] = writerSession{key: key, anchor: anchor}
	return token, nil
}

func (w *WriterCheckpoints) Capture(session string, generation uint64, plain, rich string) error {
	return w.CaptureColours(session, generation, plain, rich, nil)
}

// CaptureColours also keeps exact palette entries referenced by a private
// expanded-writer draft. It does not add anything to the authored project.
func (w *WriterCheckpoints) CaptureColours(session string, generation uint64, plain, rich string, colours []design.Color) error {
	w.mu.Lock()
	defer w.mu.Unlock()
	s, ok := w.sessions[session]
	if !ok {
		return ErrWriterSession
	}
	schema := 1
	if len(colours) != 0 {
		schema = 2
	}
	record := design.WriterCheckpoint{Schema: schema, Generation: generation, Anchor: s.anchor, Plain: plain, Rich: rich, Colours: colours}
	if err := record.Validate(); err != nil {
		return err
	}
	return w.Storage.Put(s.key, session, record)
}

func (w *WriterCheckpoints) List(ctx context.Context, id string) ([]design.WriterCopy, error) {
	key, location, err := w.workspace(ctx, id)
	if err != nil {
		return nil, err
	}
	copies, err := w.Storage.List(key)
	if err != nil || len(copies) == 0 {
		return copies, err
	}
	doc, err := w.Studio.Designs.LoadDesign(ctx, location)
	if err != nil {
		return nil, err
	}
	// The graceful shutdown flow may already have saved this very draft.
	// Hide an exact committed duplicate without mutating a journal on read.
	visible := make([]design.WriterCopy, 0, len(copies))
	for _, item := range copies {
		record, err := w.Storage.Read(key, item.Session)
		if errors.Is(err, fs.ErrNotExist) {
			continue
		}
		if err == nil && record.Generation == item.Generation && doc.AppliedWriterCheckpoint(record) {
			continue
		}
		visible = append(visible, item)
	}
	return visible, nil
}
func (w *WriterCheckpoints) Review(ctx context.Context, id, session string, generation uint64) (design.WriterReview, error) {
	key, location, err := w.workspace(ctx, id)
	if err != nil {
		return design.WriterReview{}, err
	}
	record, err := w.Storage.Read(key, session)
	if err != nil {
		return design.WriterReview{}, err
	}
	if record.Generation != generation {
		return design.WriterReview{}, ErrWriterSession
	}
	doc, err := w.Studio.Designs.LoadDesign(ctx, location)
	if err != nil {
		return design.WriterReview{}, err
	}
	return doc.ReviewWriterCheckpoint(record)
}

func (w *WriterCheckpoints) Discard(ctx context.Context, id, session string, generation uint64) error {
	key, _, err := w.workspace(ctx, id)
	if err != nil {
		return err
	}
	w.mu.Lock()
	defer w.mu.Unlock()
	active, ok := w.sessions[session]
	if ok && active.key != key {
		return ErrWriterSession
	}
	err = w.Storage.Clear(key, session, generation)
	if err == nil || (errors.Is(err, fs.ErrNotExist) && ok && generation == 0) {
		delete(w.sessions, session)
		return nil
	}
	return err
}

func (w *WriterCheckpoints) FinishApplied(ctx context.Context, id, session string, generation uint64) error {
	key, location, err := w.workspace(ctx, id)
	if err != nil {
		return err
	}
	w.mu.Lock()
	defer w.mu.Unlock()
	if active, ok := w.sessions[session]; ok && active.key != key {
		return ErrWriterSession
	}
	record, err := w.Storage.Read(key, session)
	if err != nil {
		return err
	}
	if record.Generation != generation {
		return ErrWriterSession
	}
	doc, err := w.Studio.Designs.LoadDesign(ctx, location)
	if err != nil {
		return err
	}
	if !doc.AppliedWriterCheckpoint(record) {
		return ErrWriterNotApplied
	}
	if err = w.Storage.Clear(key, session, generation); err != nil {
		return err
	}
	delete(w.sessions, session)
	return nil
}
