package install

import (
	"fmt"
	"image/png"
	"os"
	"strings"
	"testing"

	"studiora/internal/bootstrap"
)

const root = "../../"

func read(t *testing.T, path string) string {
	t.Helper()
	data, err := os.ReadFile(root + path)
	if err != nil {
		t.Fatal(err)
	}
	return string(data)
}

// A margin inside the picture makes the app look smaller than its neighbours
// in the menu and the panel.
func TestLinuxIconsFillTheirSize(t *testing.T) {
	config := read(t, "build/linux/nfpm/nfpm.yaml")
	for _, size := range []int{16, 22, 24, 32, 48, 64, 96, 128, 256, 512} {
		t.Run(fmt.Sprint(size), func(t *testing.T) {
			src := fmt.Sprintf("build/linux/icons/%d.png", size)
			entry := fmt.Sprintf("  - src: \"./%s\"\n    dst: \"/usr/share/icons/hicolor/%dx%d/apps/studiora.png\"\n", src, size, size)
			if !strings.Contains(config, entry) {
				t.Errorf("the package does not install %s in its own size", src)
			}
			file, err := os.Open(root + src)
			if err != nil {
				t.Fatal(err)
			}
			defer file.Close()
			picture, err := png.Decode(file)
			if err != nil {
				t.Fatal(err)
			}
			bounds := picture.Bounds()
			if bounds.Dx() != size || bounds.Dy() != size {
				t.Fatalf("the picture is %d by %d pixels", bounds.Dx(), bounds.Dy())
			}
			left, right, top, bottom := size, -1, size, -1
			for y := range size {
				for x := range size {
					if _, _, _, alpha := picture.At(bounds.Min.X+x, bounds.Min.Y+y).RGBA(); alpha > 0x7fff {
						left, right, top, bottom = min(left, x), max(right, x), min(top, y), max(bottom, y)
					}
				}
			}
			if width, height := right-left+1, bottom-top+1; width*100 < size*85 || height*100 < size*85 {
				t.Errorf("the artwork is only %d by %d of %d pixels", width, height, size)
			}
		})
	}
}

// Desktops join a window to its launcher by the application id: the file name
// of the launcher on Wayland, the window class on X11.
func TestLinuxLauncherMatchesTheWindow(t *testing.T) {
	config := read(t, "build/linux/nfpm/nfpm.yaml")
	for _, entry := range []string{
		"  - src: \"./bin/studiora\"\n    dst: \"/usr/local/bin/studiora\"\n",
		"  - src: \"./build/linux/desktop\"\n    dst: \"/usr/share/applications/" + bootstrap.LinuxAppID + ".desktop\"\n",
	} {
		if !strings.Contains(config, entry) {
			t.Errorf("the package lacks:\n%s", entry)
		}
	}
	lines := strings.Split(read(t, "build/linux/desktop"), "\n")
	for _, want := range []string{"Exec=studiora", "Icon=studiora", "StartupWMClass=" + bootstrap.LinuxAppID} {
		found := false
		for _, line := range lines {
			found = found || line == want
		}
		if !found {
			t.Errorf("the launcher lacks %s", want)
		}
	}
}

// The packages must name the licence of the repository and carry its text.
func TestLinuxPackagesCarryTheLicence(t *testing.T) {
	text := read(t, "LICENSE")
	for _, want := range []string{"GNU AFFERO GENERAL PUBLIC LICENSE", "Version 3, 19 November 2007"} {
		if !strings.Contains(text, want) {
			t.Errorf("LICENSE lacks %q", want)
		}
	}
	for _, path := range []string{"build/linux/nfpm/nfpm.yaml", "build/linux/nfpm-older/nfpm.yaml"} {
		config := read(t, path)
		for _, want := range []string{
			"\nlicense: \"AGPL-3.0-only\"\n",
			"  - src: \"./LICENSE\"\n    dst: \"/usr/share/doc/studiora/LICENSE\"\n",
		} {
			if !strings.Contains(config, want) {
				t.Errorf("%s lacks:\n%s", path, want)
			}
		}
	}
}

// Elcomware is a business name, not a company, so no package may call it one.
func TestPackagesNameTheirMakerCorrectly(t *testing.T) {
	for path, want := range map[string]string{
		"build/linux/nfpm/nfpm.yaml":          "vendor: \"Elcomware\"\n",
		"build/linux/nfpm-older/nfpm.yaml":    "vendor: \"Elcomware\"\n",
		"build/windows/info.json":             "\"CompanyName\": \"Elcomware\"",
		"build/windows/nsis/wails_tools.nsh":  "INFO_COMPANYNAME \"Elcomware\"",
		"build/windows/msix/app_manifest.xml": "<PublisherDisplayName>Elcomware</PublisherDisplayName>",
		"build/darwin/Info.plist":             "© 2026, Elcomware<",
	} {
		text := read(t, path)
		if !strings.Contains(text, want) || strings.Contains(text, "Elcomware Inc") {
			t.Errorf("%s does not name Elcomware as its maker", path)
		}
	}
}
