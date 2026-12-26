package drupal

import (
	"bytes"
	"encoding/json"
	"image/jpeg"
	"strings"
	"testing"

	"studiora/internal/adapters/targets/themepicture"
)

func TestThemeAndModuleIntroduceThemselves(t *testing.T) {
	src := website()
	src.Design.Meta.Author = "  Sam\n Writer "
	theme, content, _ := compileSite(t, src)

	picture, err := jpeg.DecodeConfig(bytes.NewReader(theme.Files[theme.Root+"/screenshot.jpg"]))
	if err != nil || picture.Width != themepicture.Width || picture.Height != themepicture.Height {
		t.Errorf("drawn picture: %+v, %v", picture, err)
	}
	for _, bundle := range []struct {
		root, kind string
		files      map[string][]byte
	}{{theme.Root, "drupal-custom-theme", theme.Files}, {content.Root, "drupal-custom-module", content.Files}} {
		var about struct {
			Name, Type, Description, License string
			Authors                          []struct{ Name string }
			Require                          map[string]string
		}
		if err := json.Unmarshal(bundle.files[bundle.root+"/composer.json"], &about); err != nil {
			t.Fatal(err)
		}
		if about.Name != "studiora/"+bundle.root || about.Type != bundle.kind || about.Authors[0].Name != "Sam Writer" ||
			about.License != license || about.Require["drupal/core"] != coreRequirement {
			t.Errorf("composer.json: %+v", about)
		}
		if info := string(bundle.files[bundle.root+"/"+bundle.root+".info.yml"]); !strings.Contains(info, `By Sam Writer."`) {
			t.Errorf("Drupal's list does not name the author:\n%s", info)
		}
		if readme := string(bundle.files[bundle.root+"/README.md"]); !strings.Contains(readme, "- Version: 2.1.0\n- Author: Sam Writer\n") {
			t.Errorf("README: %s", readme)
		}
	}
	if !strings.Contains(string(content.Files[content.Root+"/src/Hook/Help.php"]), "'help.page."+content.Root+"'") {
		t.Error("the module has no Help page")
	}
}

func TestOwnThemePictureIsUsedInsteadOfADrawnOne(t *testing.T) {
	src := website()
	src.Design.Site.Thumbnail = "assets/pot.png"
	theme, _, _ := compileSite(t, src)
	if info := string(theme.Files[theme.Root+"/"+theme.Root+".info.yml"]); !strings.Contains(info, `screenshot: "assets/pot.png"`) {
		t.Errorf("theme details: %s", info)
	}
	if theme.Files[theme.Root+"/"+drawnPictureFile] != nil || (Target{}).CompileMediaNames(src) != nil {
		t.Error("a chosen picture needs no drawing")
	}
	src.Design.Site.Thumbnail = "assets/gone.png"
	if theme, _, _ = compileSite(t, src); theme.Files[theme.Root+"/"+drawnPictureFile] == nil {
		t.Error("a missing picture must not leave the theme without one")
	}
}
