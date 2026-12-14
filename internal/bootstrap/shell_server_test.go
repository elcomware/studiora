//go:build server

package bootstrap

import "testing"

func TestBrowserShellBindPolicy(t *testing.T) {
	for _, tc := range []struct {
		host    string
		allowed bool
	}{
		{"", true}, {"localhost", true}, {"127.0.0.1", true}, {"[::1]", true},
		{"0.0.0.0", false}, {"[::]", false}, {"192.0.2.2", false}, {"example.test", false},
	} {
		t.Run(tc.host, func(t *testing.T) {
			t.Setenv("WAILS_SERVER_HOST", tc.host)
			if got := checkShellBind() == nil; got != tc.allowed {
				t.Fatalf("allowed = %v, want %v", got, tc.allowed)
			}
		})
	}
}
