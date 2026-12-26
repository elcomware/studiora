//go:build (!linux && !windows) || (linux && (!cgo || android)) || server

package bootstrap

import "github.com/wailsapp/wails/v3/pkg/application"

// ownWindowBar is false where the system's own bar stays: macOS, and the
// browser shell, which has no window.
const ownWindowBar = false

func frameOptions(*application.WebviewWindowOptions) {}

func serveWindowBar(*application.App, application.Window) {}
