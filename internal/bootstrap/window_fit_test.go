package bootstrap

import (
	"testing"

	"github.com/wailsapp/wails/v3/pkg/application"
)

func TestFitWindow(t *testing.T) {
	free := application.Rect{X: 0, Y: 0, Width: 1366, Height: 728}
	got, changed := fitWindow(application.Rect{X: -37, Y: -66, Width: 1440, Height: 900}, free)
	if !changed || got != free {
		t.Fatalf("a window larger than the screen must fill its free part: %+v %v", got, changed)
	}
	got, changed = fitWindow(application.Rect{X: 240, Y: -30, Width: 1440, Height: 900}, application.Rect{X: 0, Y: 40, Width: 1920, Height: 840})
	if want := (application.Rect{X: 240, Y: 40, Width: 1440, Height: 840}); !changed || got != want {
		t.Fatalf("a window too tall must keep its width: %+v %v", got, changed)
	}
	fits := application.Rect{X: 10, Y: 20, Width: 1200, Height: 700}
	if got, changed = fitWindow(fits, free); changed || got != fits {
		t.Fatalf("a window that fits must stay where it is: %+v %v", got, changed)
	}
}
