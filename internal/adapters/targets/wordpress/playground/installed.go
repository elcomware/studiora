package playground

import (
	"encoding/json"
	"os"
	"path/filepath"
	"runtime"
	"strings"
)

// hostNpmCache is npm's cache folder on this computer, unless an .npmrc moves
// it.
func hostNpmCache() string {
	for _, name := range []string{"npm_config_cache", "NPM_CONFIG_CACHE"} {
		if dir := os.Getenv(name); dir != "" {
			return dir
		}
	}
	if runtime.GOOS == "windows" {
		if local := os.Getenv("LOCALAPPDATA"); local != "" {
			return filepath.Join(local, "npm-cache")
		}
		return ""
	}
	home, err := os.UserHomeDir()
	if err != nil {
		return ""
	}
	return filepath.Join(home, ".npm")
}

// installedCLI finds the program npx installed for pkg ("name@version") at an
// earlier start, or returns "". Running it directly asks npm's server nothing
// and leaves no npm process beside the preview.
func installedCLI(cache, pkg string) string {
	at := strings.LastIndex(pkg, "@")
	if at <= 0 || !filepath.IsAbs(cache) {
		return ""
	}
	name, version := pkg[:at], pkg[at+1:]
	installs, _ := filepath.Glob(filepath.Join(cache, "_npx", "*", "node_modules"))
	for _, modules := range installs {
		// npm writes this list last, so an interrupted installation has none.
		if !exists(filepath.Join(modules, ".package-lock.json")) {
			continue
		}
		dir := filepath.Join(modules, filepath.FromSlash(name))
		data, err := os.ReadFile(filepath.Join(dir, "package.json"))
		if err != nil {
			continue
		}
		var about struct {
			Version string            `json:"version"`
			Bin     map[string]string `json:"bin"`
		}
		if json.Unmarshal(data, &about) != nil || about.Version != version || len(about.Bin) != 1 {
			continue
		}
		for _, bin := range about.Bin {
			if file := filepath.Join(dir, filepath.FromSlash(bin)); exists(file) {
				return file
			}
		}
	}
	return ""
}

// lifeline ends the preview when Studiora does. Studiora holds the other end
// of its standard input, which the system closes even after a crash; without
// it a preview nobody can see would keep its memory and its database.
const lifeline = `import{isMainThread}from"node:worker_threads";` +
	`if(isMainThread)process.stdin.on("error",()=>{}).on("close",()=>process.exit(1)).resume().unref?.()`

func directArgs(cli string) []string {
	return []string{"--import=data:text/javascript," + lifeline, cli}
}
