// Package registry is the set of CMS targets this build knows: available
// ones with their compilers and runtimes, and planned ones listed so the UI
// can show them as "coming" instead of pretending they work.
package registry

import (
	"fmt"

	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

// Registry implements ports.Targets.
type Registry struct {
	order    []string
	targets  map[string]ports.Target
	planned  map[string]ports.TargetInfo
	runtimes map[string]ports.SiteRuntime
}

var _ ports.Targets = (*Registry)(nil)

// New returns an empty registry.
func New() *Registry {
	return &Registry{targets: map[string]ports.Target{}, planned: map[string]ports.TargetInfo{}, runtimes: map[string]ports.SiteRuntime{}}
}

func (r *Registry) claim(id string) {
	if _, dup := r.targets[id]; dup {
		panic(fmt.Sprintf("registry: target %q registered twice", id))
	}
	if _, dup := r.planned[id]; dup {
		panic(fmt.Sprintf("registry: target %q registered twice", id))
	}
	if !project.ValidTargetID(id) {
		panic(fmt.Sprintf("registry: invalid target id %q", id))
	}
	r.order = append(r.order, id)
}

// Add registers an available target and, optionally, its live runtime.
func (r *Registry) Add(t ports.Target, rt ports.SiteRuntime) *Registry {
	id := t.Info().ID
	r.claim(id)
	r.targets[id] = t
	if rt != nil {
		r.runtimes[id] = rt
	}
	return r
}

// Plan lists a target that is designed but not built.
func (r *Registry) Plan(info ports.TargetInfo) *Registry {
	info.Status = ports.TargetPlanned
	info.Live = false
	r.claim(info.ID)
	r.planned[info.ID] = info
	return r
}

func (r *Registry) List() []ports.TargetInfo {
	out := make([]ports.TargetInfo, 0, len(r.order))
	for _, id := range r.order {
		if t, ok := r.targets[id]; ok {
			out = append(out, t.Info())
		} else {
			out = append(out, r.planned[id])
		}
	}
	return out
}

func (r *Registry) Get(id string) (ports.Target, error) {
	if t, ok := r.targets[id]; ok {
		return t, nil
	}
	if info, ok := r.planned[id]; ok {
		return nil, fmt.Errorf("%s: %w (planned for %s)", info.Name, ports.ErrNotAvailable, info.Milestone)
	}
	return nil, fmt.Errorf("%w: %q", ports.ErrUnknownTarget, id)
}

func (r *Registry) Runtime(id string) (ports.SiteRuntime, bool) {
	rt, ok := r.runtimes[id]
	return rt, ok
}

// Planned is the list of CMS targets on the roadmap.
var Planned = []ports.TargetInfo{
	{ID: "woocommerce", Name: "WooCommerce", Milestone: "M7",
		Description: "WordPress block theme with shop templates (product, cart, checkout).",
		Kinds:       []project.Kind{project.KindSite, project.KindTheme, project.KindPlugin}},
	{ID: "drupal", Name: "Drupal", Milestone: "M8",
		Description: "Drupal theme (Twig templates, regions, libraries) and modules.",
		Kinds:       []project.Kind{project.KindSite, project.KindTheme, project.KindPlugin}},
	{ID: "joomla", Name: "Joomla", Milestone: "M9",
		Description: "Joomla template and extensions.",
		Kinds:       []project.Kind{project.KindSite, project.KindTheme, project.KindPlugin}},
}
