//go:build windows && !server

package bootstrap

import "github.com/wailsapp/wails/v3/pkg/application"

// ownWindowBar says that Studiora draws the bar with the window buttons.
const ownWindowBar = true

// frameOptions removes the system bar. Windows keeps the shadow, the rounded
// corners and snapping, and treats the page's app-region as a real title bar.
func frameOptions(options *application.WebviewWindowOptions) {
	options.Frameless = true
	options.Windows.NonClientRegionSupport = true
}

func serveWindowBar(*application.App, application.Window) {}
