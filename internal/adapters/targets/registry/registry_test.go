package registry

import (
	"errors"
	"testing"

	"studiora/internal/adapters/targets/html"
	"studiora/internal/adapters/targets/wordpress"
	"studiora/internal/ports"
)

func TestRegistry(t *testing.T) {
	r := New().Add(wordpress.Target{}, nil).Add(html.Target{}, nil)
	for _, p := range Planned {
		r.Plan(p)
	}
	list := r.List()
	if len(list) != 2+len(Planned) || list[0].ID != "wordpress" || list[1].ID != "html" {
		t.Fatalf("list = %+v", list)
	}
	for _, info := range list[2:] {
		if info.Status != ports.TargetPlanned || info.Milestone == "" {
			t.Errorf("%s must be planned with a milestone", info.ID)
		}
	}
	if _, err := r.Get("wordpress"); err != nil {
		t.Fatal(err)
	}
	if _, err := r.Get("joomla"); !errors.Is(err, ports.ErrNotAvailable) {
		t.Fatalf("planned target: %v", err)
	}
	if _, err := r.Get("nope"); !errors.Is(err, ports.ErrUnknownTarget) {
		t.Fatalf("unknown target: %v", err)
	}
	if _, ok := r.Runtime("html"); ok {
		t.Fatal("html has no runtime")
	}
}

func TestDuplicatePanics(t *testing.T) {
	defer func() {
		if recover() == nil {
			t.Fatal("want panic")
		}
	}()
	New().Add(html.Target{}, nil).Add(html.Target{}, nil)
}
