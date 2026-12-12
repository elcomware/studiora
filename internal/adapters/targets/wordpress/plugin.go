package wordpress

// Plugin projects. Plugin starters are written with placeholder identity: the slug
// "studiora-starter" (text domain, block namespace) and the display name
// "Studiora Starter". Personalize swaps both for the project's own, escaping
// the display name for the file type it lands in. Starters keep the display
// name out of PHP strings and code, so only headers and JSON carry it.
import (
	"encoding/json"
	"path"
	"strings"
)

const (
	// MainFile is the plugin's entry file. Activation path: <slug>/plugin.php.
	MainFile    = "plugin.php"
	StarterSlug = "studiora-starter"
	StarterName = "Studiora Starter"
)

// PluginRequired lists the files a plugin folder must contain to export.
var PluginRequired = []string{MainFile}

// ActivationPath is what WordPress calls the plugin: folder/main file.
func ActivationPath(slug string) string { return slug + "/" + MainFile }

var textExt = map[string]bool{".php": true, ".js": true, ".json": true, ".txt": true, ".css": true, ".md": true, ".html": true}

// PersonalizePluginFile returns a starter file's bytes rewritten for the project, and
// whether it changed. Binary and unknown files pass through.
func PersonalizePluginFile(p string, data []byte, name, slug string) ([]byte, bool, error) {
	ext := path.Ext(p)
	if !textExt[ext] {
		return data, false, nil
	}
	out := data
	if p == MainFile {
		var err error
		out, err = RewriteHeader(out, map[string]string{"Plugin Name": name, "Text Domain": slug})
		if err != nil {
			return nil, false, err
		}
	}
	if ext == ".json" {
		quoted, _ := json.Marshal(name)
		inner := string(quoted[1 : len(quoted)-1]) // drop only the outer quotes
		out = []byte(strings.ReplaceAll(string(out), StarterName, inner))
	}
	out = []byte(strings.ReplaceAll(string(out), StarterSlug, slug))
	return out, string(out) != string(data), nil
}
