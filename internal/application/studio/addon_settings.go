package studio

import (
	"context"
	"encoding/json"

	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

// AddOnSettings returns what an add-on keeps in the project in dir, or nil.
func (s *Service) AddOnSettings(ctx context.Context, dir, id string) (json.RawMessage, error) {
	if _, err := s.Store.Load(ctx, dir); err != nil {
		return nil, err
	}
	all, err := s.Settings.AddOnSettings(ctx, project.Layout{Root: dir})
	return all[id], err
}

// SaveAddOnSettings keeps them, or removes them when there is no data.
func (s *Service) SaveAddOnSettings(ctx context.Context, dir, id string, data json.RawMessage) error {
	if _, err := s.Store.Load(ctx, dir); err != nil {
		return err
	}
	return s.Settings.SaveAddOnSettings(ctx, project.Layout{Root: dir}, id, data)
}

// addOnFiles lets the add-ons that the project is set up for change its own
// theme or plugin.
func (s *Service) addOnFiles(ctx context.Context, layout project.Layout, target string, src ports.Source, bundles []export.Bundle) ([]export.Bundle, []design.Issue, error) {
	if s.Settings == nil {
		return bundles, nil, nil
	}
	settings, err := s.Settings.AddOnSettings(ctx, layout)
	if err != nil || len(settings) == 0 {
		return bundles, nil, err
	}
	bundles, issues := s.AddOns.Files(ctx, target, src, bundles, settings)
	return bundles, issues, nil
}
