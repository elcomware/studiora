package targetcoverage

import (
	"bytes"
	"strings"
	"testing"
)

func TestLocalFontSourceIsCompiledOrReportedByEveryTarget(t *testing.T) {
	for _, target := range registeredTargets(t) {
		t.Run(target.Info().ID, func(t *testing.T) {
			src := source(t)
			font := &src.Design.Tokens.Fonts[0]
			font.Source = "assets/studio-test.woff2"
			// The upload boundary checks the actual format. This isolated
			// compiler fixture checks that it ships the exact opaque bytes.
			data := []byte("test-font-bytes")
			src.Assets["studio-test.woff2"] = data
			out := compile(t, target, src)
			if !reported(target, src, "tokens.fonts[0].source", "") {
				shipped := false
				for path, contents := range out.files {
					if strings.HasSuffix(path, "/assets/studio-test.woff2") && bytes.Equal(contents, data) {
						shipped = true
					}
				}
				if !shipped {
					t.Fatal("output lost the font file")
				}
				if isBlockTheme(out, src.Slug) {
					cfg := string(out.files["coverage/theme.json"])
					if !strings.Contains(cfg, "fontFace") || !strings.Contains(cfg, "file:./assets/studio-test.woff2") {
						t.Fatal("block theme did not register the local font")
					}
				} else if !strings.Contains(out.css, "@font-face") ||
					!strings.Contains(out.css, "assets/studio-test.woff2") ||
					!strings.Contains(out.css, "font-display: swap") {
					t.Fatal("stylesheet did not register the local font")
				}
			}
			delete(src.Assets, "studio-test.woff2")
			missing := compile(t, target, src)
			if !reported(target, src, "tokens.fonts[0].source", "") ||
				strings.Contains(missing.css, "studio-test.woff2") ||
				strings.Contains(string(missing.files["coverage/theme.json"]), "studio-test.woff2") {
				t.Fatal("missing font must report the issue and use only the fallback stack")
			}
		})
	}
}
