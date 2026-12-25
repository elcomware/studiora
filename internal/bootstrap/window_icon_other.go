//go:build !linux || !cgo || gtk3 || android || server

package bootstrap

import "github.com/wailsapp/wails/v3/pkg/application"

// Windows and macOS take the icon from the app file, and the browser shell has
// no window.
func setWindowIcon(*application.App) {}
