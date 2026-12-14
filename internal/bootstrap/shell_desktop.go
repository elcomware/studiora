//go:build !server

package bootstrap

// browserShell is false in the desktop build: native windows and dialogs.
const browserShell = false

// The desktop WebView does not run the browser shell listener.
func checkShellBind() error { return nil }
