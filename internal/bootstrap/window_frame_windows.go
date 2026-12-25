//go:build windows && !server

package bootstrap

import (
	"sync"

	"github.com/wailsapp/wails/v3/pkg/application"
	"github.com/wailsapp/wails/v3/pkg/events"
)

// ownWindowBar says that Studiora draws the bar with the window buttons.
const ownWindowBar = true

// frameOptions removes the system bar. Windows keeps the shadow, the rounded
// corners and snapping, and treats the page's app-region as a real title bar.
func frameOptions(options *application.WebviewWindowOptions) {
	options.Frameless = true
	options.Windows.NonClientRegionSupport = true
}

// serveWindowBar brings the whole window on the screen. Linux desktops do that
// by themselves; Windows centres a large window past the edges of a small one.
func serveWindowBar(_ *application.App, window application.Window) {
	var once sync.Once
	window.OnWindowEvent(events.Common.WindowRuntimeReady, func(*application.WindowEvent) {
		once.Do(func() {
			screen, err := window.GetScreen()
			if err != nil || screen == nil {
				return
			}
			if place, tooLarge := fitWindow(window.Bounds(), screen.WorkArea); tooLarge {
				window.SetBounds(place)
				window.Maximise()
			}
		})
	})
}
