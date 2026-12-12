//go:build !server

package bootstrap

// browserShell is false in the desktop build: native windows and dialogs.
const browserShell = false
