//go:build server

package bootstrap

import (
	"fmt"
	"net/netip"
	"os"
	"strings"
)

// browserShell is true in the Wails server build: the app is served to a
// web browser on localhost and has no native windows or dialogs.
const browserShell = true

// The browser shell exposes local filesystem operations without user
// authentication. An origin check is not an access control for network peers.
func checkShellBind() error {
	host := os.Getenv("WAILS_SERVER_HOST")
	if host == "" || strings.EqualFold(host, "localhost") {
		return nil
	}
	addr, err := netip.ParseAddr(strings.TrimSuffix(strings.TrimPrefix(host, "["), "]"))
	if err == nil && addr.IsLoopback() {
		return nil
	}
	return fmt.Errorf("the Studiora browser shell is local-only: set WAILS_SERVER_HOST to localhost or a loopback IP")
}
