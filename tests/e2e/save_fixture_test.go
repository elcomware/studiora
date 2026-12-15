//go:build e2e

package e2e

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"path/filepath"
	"sync"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

// Optional failure injection. Scope it to one synthetic project, including
// during unload, when Chromium may no longer intercept requests in Playwright.
type gatedDesignStore struct {
	ports.DesignStore
	blocked sync.Map
}

func (s *gatedDesignStore) SaveDesign(ctx context.Context, layout project.Layout, doc design.Document) (design.Document, error) {
	if _, blocked := s.blocked.Load(filepath.Clean(layout.Root)); blocked {
		return design.Document{}, errors.New("test save is unavailable")
	}
	return s.DesignStore.SaveDesign(ctx, layout, doc)
}

func (s *gatedDesignStore) control(parent string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var command struct {
			Dir   string
			Block bool
		}
		if r.Method != http.MethodPost ||
			json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&command) != nil ||
			filepath.Dir(filepath.Clean(command.Dir)) != parent {
			http.Error(w, "expected one fixture project", http.StatusBadRequest)
			return
		}
		dir := filepath.Clean(command.Dir)
		if command.Block {
			s.blocked.Store(dir, true)
		} else {
			s.blocked.Delete(dir)
		}
		w.WriteHeader(http.StatusNoContent)
	}
}
