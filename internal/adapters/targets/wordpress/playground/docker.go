package playground

import (
	"context"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

// Engine says how the Playground CLI runs.
type Engine string

const (
	// EngineNode runs npx on the host (Node.js 24.18+ installed).
	EngineNode Engine = "node"
	// EngineDocker runs npx in a Node container, for machines that keep
	// developer tools in Docker instead of installing them.
	EngineDocker Engine = "docker"
)

// DefaultImage is the Node image used by EngineDocker.
const DefaultImage = "node:24-slim"

// DockerSpec is what a containerised run needs.
type DockerSpec struct {
	Image string
	Name  string
	// Binds are host paths mounted at the same path in the container, so
	// Playground's --mount arguments work unchanged.
	Binds []string
	// CacheDir keeps the npm package and WordPress ZIP caches between runs.
	CacheDir string
	// UID and GID run the container as the user, so files written into the
	// project are theirs, not root's. Negative skips --user (Windows).
	UID, GID int
}

var containerNameRe = regexp.MustCompile(`[^a-zA-Z0-9_.-]`)

// ContainerName is the container name for a project.
func ContainerName(projectID string) string {
	return "studiora-" + containerNameRe.ReplaceAllString(projectID, "-")
}

// DockerArgs builds `docker run …` around the npx argument list. Host
// networking makes the server's 127.0.0.1 listener the host's (Linux;
// Docker Desktop needs host networking enabled).
func DockerArgs(d DockerSpec, npxArgs []string) []string {
	args := []string{"run", "--rm", "--name", d.Name, "--network", "host", "-e", "HOME=/tmp"}
	if d.UID >= 0 && d.GID >= 0 {
		args = append(args, "--user", fmt.Sprintf("%d:%d", d.UID, d.GID))
	}
	if d.CacheDir != "" {
		args = append(args, "-e", "npm_config_cache=/npm-cache", "-v", d.CacheDir+":/npm-cache",
			"-v", dockerCoreCache(d.CacheDir)+":/tmp/.wordpress-playground")
	}
	for _, b := range d.Binds {
		args = append(args, "-v", b+":"+b)
	}
	args = append(args, d.Image, "npx")
	return append(args, npxArgs...)
}

func dockerCoreCache(cacheDir string) string {
	if cacheDir == "" {
		return ""
	}
	return filepath.Join(cacheDir, "wordpress")
}

// dockerProcess stops the container itself on Terminate: signalling the
// docker CLI alone can leave the container running.
type dockerProcess struct {
	Process
	docker, name string
}

func (p dockerProcess) Terminate(grace time.Duration) error {
	ctx, cancel := context.WithTimeout(context.Background(), grace+10*time.Second)
	defer cancel()
	secs := fmt.Sprint(int(grace.Seconds()))
	_ = exec.CommandContext(ctx, p.docker, "stop", "-t", secs, p.name).Run()
	_ = exec.CommandContext(ctx, p.docker, "rm", "-f", p.name).Run()
	return p.Process.Terminate(grace)
}

// dockerAvailable reports whether the Docker daemon answers.
func dockerAvailable(ctx context.Context, docker string) error {
	out, err := exec.CommandContext(ctx, docker, "version", "--format", "{{.Server.Version}}").CombinedOutput()
	if err != nil {
		return fmt.Errorf("docker: %v: %s", err, strings.TrimSpace(string(out)))
	}
	return nil
}

func (r *Runtime) launchDocker(name string, npxArgs []string, binds []string, dir string, log io.Writer) (Process, error) {
	_ = exec.Command(r.Docker, "rm", "-f", name).Run() // a container left by a crash
	if r.CacheDir != "" {
		if err := os.MkdirAll(dockerCoreCache(r.CacheDir), 0o755); err != nil {
			return nil, err
		}
	}
	spec := DockerSpec{Image: r.Image, Name: name, Binds: binds, CacheDir: r.CacheDir, UID: os.Getuid(), GID: os.Getgid()}
	p, err := r.Launch(r.Docker, DockerArgs(spec, npxArgs), dir, log)
	if err != nil {
		return nil, err
	}
	return dockerProcess{Process: p, docker: r.Docker, name: name}, nil
}
