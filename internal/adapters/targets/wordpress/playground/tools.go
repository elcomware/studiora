package playground

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
)

// An app opened from the Dock, Start menu or a Linux launcher does not read
// the shell profile. Its PATH often lacks Homebrew, nvm or a Node.js that was
// installed after sign-in, although the same command works in a terminal.
// host describes where to look then; tests replace it.
type host struct {
	goos string
	home string
	env  func(string) string
}

func thisHost() host {
	home, _ := os.UserHomeDir()
	return host{goos: runtime.GOOS, home: home, env: os.Getenv}
}

// under joins elem to base, or returns "" when base is unknown, so an unset
// variable never turns into a path relative to the working directory.
func under(base string, elem ...string) string {
	if base == "" || !filepath.IsAbs(base) {
		return ""
	}
	return filepath.Join(append([]string{base}, elem...)...)
}

// nodeDirs lists existing folders where installers and version managers put
// Node.js. Version managers come newest first.
func (h host) nodeDirs() []string {
	var patterns []string
	switch h.goos {
	case "windows":
		patterns = []string{
			under(h.env("ProgramFiles"), "nodejs"),
			under(h.env("LOCALAPPDATA"), "Programs", "nodejs"),
			under(h.env("NVM_SYMLINK")),
			under(h.env("APPDATA"), "nvm", "v*"),
			under(h.env("APPDATA"), "fnm", "node-versions", "*", "installation"),
			under(h.env("ProgramFiles"), "Volta"),
		}
	case "darwin":
		patterns = []string{
			"/opt/homebrew/bin", "/usr/local/bin",
			"/opt/homebrew/opt/node@*/bin", "/usr/local/opt/node@*/bin",
			under(h.home, "Library", "Application Support", "fnm", "node-versions", "*", "installation", "bin"),
		}
	default:
		patterns = []string{"/usr/local/bin", "/snap/bin", under(h.home, ".local", "bin")}
	}
	if h.goos != "windows" {
		patterns = append(patterns,
			under(h.env("NVM_DIR"), "versions", "node", "v*", "bin"),
			under(h.home, ".nvm", "versions", "node", "v*", "bin"),
			under(h.home, ".local", "share", "fnm", "node-versions", "*", "installation", "bin"),
			under(h.home, ".local", "share", "mise", "installs", "node", "*", "bin"),
			under(h.home, ".asdf", "installs", "nodejs", "*", "bin"),
			under(h.home, ".volta", "bin"),
		)
	}
	return existingDirs(patterns)
}

// dockerDirs lists existing folders where Docker keeps its command.
func (h host) dockerDirs() []string {
	switch h.goos {
	case "windows":
		return nil // see dockerRuns
	case "darwin":
		return existingDirs([]string{
			"/usr/local/bin", "/opt/homebrew/bin", under(h.home, ".docker", "bin"), under(h.home, ".orbstack", "bin"),
			"/Applications/Docker.app/Contents/Resources/bin",
		})
	default:
		return existingDirs([]string{"/usr/local/bin", "/snap/bin", under(h.home, "bin")})
	}
}

// dockerRuns reports whether the Docker engine can work here. It mounts host
// folders at the same path inside a Linux container, which a Windows path
// such as C:\Sites cannot be.
func (h host) dockerRuns() bool { return h.goos != "windows" }

func existingDirs(patterns []string) []string {
	var dirs []string
	for _, pattern := range patterns {
		if pattern == "" {
			continue
		}
		matches, _ := filepath.Glob(pattern)
		slices.SortFunc(matches, newestFirst)
		for _, dir := range matches {
			if info, err := os.Stat(dir); err == nil && info.IsDir() && !slices.Contains(dirs, dir) {
				dirs = append(dirs, dir)
			}
		}
	}
	return dirs
}

func newestFirst(a, b string) int {
	return slices.Compare(versionInPath(b), versionInPath(a))
}

// versionInPath reads the version folder of a path such as
// ~/.nvm/versions/node/v24.18.1/bin or /opt/homebrew/opt/node@24/bin.
func versionInPath(path string) []int {
	parts := strings.Split(filepath.ToSlash(path), "/")
	for _, part := range slices.Backward(parts) { // the folders above may hold numbers too
		part = strings.TrimPrefix(strings.TrimPrefix(part, "node@"), "v")
		var v [3]int
		if n, _ := fmt.Sscanf(part, "%d.%d.%d", &v[0], &v[1], &v[2]); n > 0 {
			return v[:]
		}
	}
	return nil
}

// commandIn returns the full path of an executable in dir, or "". On Windows
// it finds node.exe and npx.cmd through PATHEXT.
func commandIn(dir, name string) string {
	path, err := exec.LookPath(filepath.Join(dir, name))
	if err != nil {
		return ""
	}
	return path
}

// findNode returns the version, node and npx commands to use: the PATH's own
// when new enough, otherwise the first suitable installation in dirs. When
// none suits, it reports what the PATH had, or an unsuitable one it found.
func findNode(ctx context.Context, dirs []string, version func(ctx context.Context, node string) (string, error)) (out, node, npx string, err error) {
	usable := func(out string, err error) bool {
		v, ok := ParseNodeVersion(out)
		return err == nil && ok && AtLeast(v, MinNode)
	}
	out, err = version(ctx, "node")
	if usable(out, err) {
		return out, "node", "npx", nil
	}
	for _, dir := range dirs {
		if ctx.Err() != nil {
			break
		}
		node, npx := commandIn(dir, "node"), commandIn(dir, "npx")
		if node == "" || npx == "" {
			continue
		}
		found, foundErr := version(ctx, node)
		if usable(found, foundErr) {
			return found, node, npx, nil
		}
		if err != nil && foundErr == nil {
			out, err = found, nil // too old says more than missing
		}
	}
	return out, "node", "npx", err
}

// findDocker returns the command to use for Docker.
func findDocker(dirs []string) string {
	if _, err := exec.LookPath("docker"); err == nil {
		return "docker"
	}
	for _, dir := range dirs {
		if path := commandIn(dir, "docker"); path != "" {
			return path
		}
	}
	return "docker"
}

var errDockerPaths = errors.New("the Docker preview cannot use Windows folders")

// toolCommand prepares a command line tool. A tool given by its full path
// also gets its folder first on PATH: npx starts "node" by name, and Docker
// its credential helpers.
func toolCommand(ctx context.Context, name string, args ...string) *exec.Cmd {
	cmd := exec.CommandContext(ctx, name, args...)
	if filepath.IsAbs(name) {
		cmd.Env = append(os.Environ(), "PATH="+filepath.Dir(name)+string(os.PathListSeparator)+os.Getenv("PATH"))
	}
	hideConsole(cmd)
	return cmd
}
