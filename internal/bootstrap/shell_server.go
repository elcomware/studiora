//go:build server

package bootstrap

// browserShell is true in the Wails server build: the app is served to a
// web browser on localhost and has no native windows or dialogs.
const browserShell = true
