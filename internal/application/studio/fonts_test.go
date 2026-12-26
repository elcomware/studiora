package studio

import (
	"encoding/base64"
	"errors"
	"os"
	"strings"
	"testing"

	"studiora/internal/domain/project"
)

func TestLocalFontUploadAndReference(t *testing.T) {
	f, err := os.ReadFile("../../../frontend/e2e/fixtures/studio-fixture.woff2.b64")
	if err != nil {
		t.Fatal(err)
	}
	data, err := base64.StdEncoding.DecodeString(strings.TrimSpace(string(f)))
	if err != nil {
		t.Fatal(err)
	}
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	a, err := e.studio.AddAsset(ctx, dir, "Studio Fixture.WOFF2", data)
	if err != nil || a.Kind != "font" || a.Name != "studio-fixture.woff2" {
		t.Fatalf("local font not accepted: %+v %v", a, err)
	}
	if _, err := e.studio.AddAsset(ctx, dir, "fake.woff2", data[:12]); !errors.Is(err, ErrAssetType) {
		t.Fatalf("truncated font must be rejected: %v", err)
	}
	ws, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	ws.Design.Tokens.Fonts[0].Source = "assets/" + a.Name
	frame, err := e.studio.RenderCanvas(ctx, ws.Manifest.ID, *ws.Design, ws.Design.Pages[0].ID, "", "")
	if err != nil || !strings.Contains(frame.CSS, `src: url("assets/studio-fixture.woff2") format("woff2")`) {
		t.Fatalf("local font missing in draft canvas stylesheet: %v", err)
	}
	if _, err := e.studio.SaveDesign(ctx, dir, *ws.Design); err != nil {
		t.Fatal(err)
	}
	if err := e.studio.RemoveAsset(ctx, dir, a.Name); !errors.Is(err, ErrAssetInUse) {
		t.Fatalf("can remove a font that's still in use: %v", err)
	}
}
