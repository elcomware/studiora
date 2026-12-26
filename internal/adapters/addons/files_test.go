package addons

import (
	"context"
	"encoding/json"
	"strings"
	"testing"

	"studiora/internal/domain/addon"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestAPackChangesTheProjectsOwnTheme(t *testing.T) {
	s := newSet(t)
	wasm, err := code()
	if err != nil {
		t.Fatal(err)
	}
	manifest := `{"contract":1,"id":"kit","name":{"en":"Kit"},"version":"1.0.0","released":"2026-12-20","product":"notes",
		"hooks":["files"],"targets":["wordpress"],"kinds":["site","theme"]}`
	addFile(t, s, "kit-1.0.0", map[string][]byte{addon.CodeFile: wasm, addon.ManifestFile: []byte(manifest)}, packKey)
	own := []export.Bundle{
		{Kind: export.KindContent, Root: "acme-content"},
		{Kind: export.KindTheme, Root: "acme", Version: "1.2.0", Files: map[string][]byte{
			"acme/functions.php": []byte("old"), "acme/theme.json": []byte("{}"), "acme/parts/header.html": []byte("h"), "acme/inc/more.php": []byte("m")},
			Media: map[string]export.MediaRef{"acme/assets/photo.jpg": {Name: "photo.jpg", Size: 3}}}}
	ask := func(target string, kind project.Kind, id, settings string) ([]export.Bundle, string) {
		t.Helper()
		out, issues := s.Files(context.Background(), target, ports.Source{Kind: kind, Slug: "acme"}, own, map[string]json.RawMessage{id: json.RawMessage(settings)})
		if len(issues) > 1 {
			t.Fatal(issues)
		}
		if len(issues) == 1 {
			return out, issues[0].Code + ": " + issues[0].Message
		}
		return out, ""
	}

	out, said := ask("wordpress", project.KindTheme, "kit", `{"say":"hello"}`)
	files := out[1].Files
	if said != "" || string(files["acme/functions.php"]) != "<?php // hello, acme/functions.php\nold" || string(files["acme/kit/start.php"]) != "<?php" ||
		string(files["acme/theme.json"]) != "{}" || len(out[1].Media) != 1 || len(out[0].Files) != 0 {
		t.Errorf("%q, %q", said, files)
	}
	if string(own[1].Files["acme/functions.php"]) != "old" || len(own[1].Files) != 4 {
		t.Error("it changed the bundle it was given")
	}
	for name, test := range map[string]struct{ settings, said string }{
		"outside the theme":     {`{"add":"other/x.php"}`, "is not allowed"},
		"up and out":            {`{"add":"acme/../x.php"}`, "is not allowed"},
		"a file it did not see": {`{"add":"acme/theme.json"}`, "has its own file"},
		"the same in capitals":  {`{"add":"acme/Assets/Photo.jpg"}`, "has its own file"},
		"nothing":               {`{"say":"nothing"}`, "added nothing"},
	} {
		out, said := ask("wordpress", project.KindSite, "kit", test.settings)
		if !strings.HasPrefix(said, "addon-failed-kit: ") || !strings.Contains(said, test.said) || len(out[1].Files) != 4 {
			t.Errorf("%s: %q, %d files", name, said, len(out[1].Files))
		}
	}
	if out, said := ask("html", project.KindTheme, "kit", `{}`); said != "" || len(out[1].Files) != 4 {
		t.Errorf("another target: %q", said)
	}
	if _, said := ask("wordpress", project.KindTheme, "gone", `{}`); !strings.HasPrefix(said, "addon-missing-gone: ") {
		t.Errorf("a pack that is not here: %q", said)
	}
	s.mu.Lock()
	s.Clock, s.loaded = clock("2027-06-01"), false
	s.mu.Unlock()
	if out, said := ask("wordpress", project.KindTheme, "kit", `{}`); !strings.HasPrefix(said, "addon-locked-kit: ") || len(out[1].Files) != 4 {
		t.Errorf("after the paid year: %q", said)
	}
}
