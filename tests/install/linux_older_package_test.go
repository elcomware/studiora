package install

import (
	"strings"
	"testing"
)

// Both Linux packages carry the same program files. Only the libraries they
// ask for differ, and the AppArmor profile that older systems cannot read.
func TestOlderLinuxPackageInstallsTheSameFiles(t *testing.T) {
	contents := func(path string) string {
		_, rest, found := strings.Cut(read(t, path), "\ncontents:\n")
		if !found {
			t.Fatalf("%s has no contents", path)
		}
		files, _, _ := strings.Cut(rest, "\n\n")
		files, _, _ = strings.Cut(files, "\n  # Ubuntu 24.04+ denies")
		return strings.TrimSpace(files)
	}
	current, older := contents("build/linux/nfpm/nfpm.yaml"), contents("build/linux/nfpm-older/nfpm.yaml")
	if current != older {
		t.Errorf("the older package installs\n%s\n\nwant\n%s", older, current)
	}
	field := func(path, name string) string {
		for _, line := range strings.Split(read(t, path), "\n") {
			if value, ok := strings.CutPrefix(line, name+": "); ok {
				return value
			}
		}
		return ""
	}
	for _, name := range []string{"name", "version", "release"} {
		if a, b := field("build/linux/nfpm/nfpm.yaml", name), field("build/linux/nfpm-older/nfpm.yaml", name); a == "" || a != b {
			t.Errorf("%s differs: %s and %s", name, a, b)
		}
	}
}
