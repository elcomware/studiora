package playground

import (
	"fmt"
	"io"
	"os"
	"path/filepath"
	"runtime"
)

// npmTransfer observes only the shallow directory of in-flight npm cache
// writes. npm's HTTP log reports completed responses, not every streamed
// byte, so a large package can be received while npx appears quiet.
type npmTransfer struct {
	dir      string
	previous map[string]int64
}

func (r *Runtime) watchNpmTransfer(engine Engine, workDir string) npmTransfer {
	cache := r.CacheDir
	if engine == EngineNode {
		cache = os.Getenv("npm_config_cache")
		if cache == "" {
			cache = os.Getenv("NPM_CONFIG_CACHE")
		}
		if cache == "" {
			if runtime.GOOS == "windows" {
				if local := os.Getenv("LOCALAPPDATA"); local != "" {
					cache = filepath.Join(local, "npm-cache")
				}
			} else if home, err := os.UserHomeDir(); err == nil {
				cache = filepath.Join(home, ".npm")
			}
		}
	}
	if cache == "" {
		return npmTransfer{}
	}
	if !filepath.IsAbs(cache) {
		cache = filepath.Join(workDir, cache)
	}
	d := npmTransfer{dir: filepath.Join(cache, "_cacache", "tmp")}
	d.previous = d.sizes()
	return d
}

func (d npmTransfer) sizes() map[string]int64 {
	if d.dir == "" {
		return nil
	}
	dir, err := os.Open(d.dir)
	if err != nil {
		return nil
	}
	defer dir.Close()
	// Don't walk installations or enumerate an unbounded pile of stale
	// entries. Ignore unrelated file kinds (notably symlinks).
	const maxEntries = 256
	entries, err := dir.ReadDir(maxEntries + 1)
	if (err != nil && err != io.EOF) || len(entries) > maxEntries {
		return nil
	}
	sizes := make(map[string]int64, len(entries))
	for _, entry := range entries {
		if entry.Type().IsRegular() {
			if info, err := entry.Info(); err == nil && info.Mode().IsRegular() {
				sizes[entry.Name()] = info.Size()
			}
		}
	}
	return sizes
}

func (d *npmTransfer) record(log io.Writer) bool {
	next := d.sizes()
	if next == nil {
		return false
	}
	var growth int64
	for name, size := range next {
		if delta := size - d.previous[name]; delta > 0 {
			growth += delta
		}
	}
	d.previous = next
	if growth == 0 {
		return false
	}
	_, err := fmt.Fprintf(log, "studiora: received %d more bytes of preview runtime packages\n", growth)
	return err == nil
}
