package wordpress

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestPersonalizeMainFileHeaderAndSlug(t *testing.T) {
	in := "<?php\n/**\n * Plugin Name: Studiora Starter\n * Text Domain: studiora-starter\n */\nregister('studiora-starter');\n"
	got, changed, err := PersonalizePluginFile(MainFile, []byte(in), `Bob's "Blocks"`, "bobs-blocks")
	if err != nil || !changed {
		t.Fatal(err)
	}
	s := string(got)
	if !strings.Contains(s, `Plugin Name: Bob's "Blocks"`) || !strings.Contains(s, "Text Domain: bobs-blocks") ||
		!strings.Contains(s, "register('bobs-blocks')") || strings.Contains(s, "studiora-starter") {
		t.Fatal(s)
	}
}

func TestPersonalizeJSONEscapesName(t *testing.T) {
	in := `{"name":"studiora-starter/hello","title":"Hello (Studiora Starter)","textdomain":"studiora-starter"}`
	got, _, err := PersonalizePluginFile("blocks/hello/block.json", []byte(in), `Bob's "Blocks"`, "bobs-blocks")
	if err != nil {
		t.Fatal(err)
	}
	var v map[string]string
	if err := json.Unmarshal(got, &v); err != nil {
		t.Fatalf("personalised JSON must stay valid: %v\n%s", err, got)
	}
	if v["name"] != "bobs-blocks/hello" || v["title"] != `Hello (Bob's "Blocks")` || v["textdomain"] != "bobs-blocks" {
		t.Fatal(v)
	}
}

func TestPersonalizeLeavesBinaryAlone(t *testing.T) {
	data := []byte("studiora-starter\x00")
	got, changed, _ := PersonalizePluginFile("assets/icon.png", data, "X", "x")
	if changed || string(got) != string(data) {
		t.Fatal("binary changed")
	}
	if ActivationPath("acme") != "acme/plugin.php" {
		t.Fatal("activation path")
	}
}
