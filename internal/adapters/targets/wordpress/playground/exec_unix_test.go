//go:build !windows

package playground

import (
	"os"
	"os/exec"
	"strconv"
	"strings"
	"testing"
	"time"
)

// Terminate must stop the child the CLI spawns, not only the parent, or
// closing Studiora would leave WordPress servers running.
func TestTerminateStopsWholeProcessGroup(t *testing.T) {
	if _, err := exec.LookPath("sh"); err != nil {
		t.Skip("sh not available")
	}
	out := &tailBuffer{max: 64}
	p, err := execLauncher("sh", []string{"-c", "sleep 30 & echo $!; wait"}, t.TempDir(), out)
	if err != nil {
		t.Fatal(err)
	}
	deadline := time.Now().Add(2 * time.Second)
	for out.String() == "" && time.Now().Before(deadline) {
		time.Sleep(10 * time.Millisecond)
	}
	child, err := strconv.Atoi(strings.TrimSpace(out.String()))
	if err != nil {
		t.Fatalf("no child pid: %q", out.String())
	}
	if err := p.Terminate(2 * time.Second); err != nil {
		t.Fatal(err)
	}
	p.Wait()
	deadline = time.Now().Add(2 * time.Second)
	for time.Now().Before(deadline) {
		if _, err := os.Stat("/proc/" + strconv.Itoa(child)); err != nil {
			return // child gone
		}
		if b, _ := os.ReadFile("/proc/" + strconv.Itoa(child) + "/stat"); strings.Contains(string(b), ") Z ") {
			return // zombie awaiting reaping by init: stopped
		}
		time.Sleep(20 * time.Millisecond)
	}
	t.Fatalf("child %d still running after Terminate", child)
}
