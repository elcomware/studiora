package bootstrap

import "github.com/wailsapp/wails/v3/pkg/application"

// fitWindow returns the place for a window that is larger than the free part
// of its screen, and false when the window fits as it is. Studiora's own bar is
// the only handle of its window, so no part of it may start off the screen.
func fitWindow(window, free application.Rect) (application.Rect, bool) {
	if window.Width <= free.Width && window.Height <= free.Height {
		return window, false
	}
	window.Width = min(window.Width, free.Width)
	window.Height = min(window.Height, free.Height)
	window.X = free.X + (free.Width-window.Width)/2
	window.Y = free.Y + (free.Height-window.Height)/2
	return window, true
}
