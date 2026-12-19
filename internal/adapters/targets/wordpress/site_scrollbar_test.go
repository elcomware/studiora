package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestScrollbarStylesheetIsPublicOnlyAndOptIn(t *testing.T) {
	d := loadStarter(t, "simple")
	root := ""
	off := compileStarterTheme(t, d)
	root = off.Root + "/"
	if _, yes := off.Files[root+"studiora-scrollbar.css"]; yes {
		t.Fatal("unchanged themes should not ship a scrollbar stylesheet")
	}
	d.Site = &design.Site{Scrollbar: &design.SiteScrollbar{Thumb: "contrast", Track: "base"}}
	saved := d.ForWrite()
	on := compileStarterTheme(t, &saved)
	css := string(on.Files[root+"studiora-scrollbar.css"])
	hooks := string(on.Files[root+"functions.php"])
	if !strings.Contains(css, ":root { scrollbar-color: #111111 #ffffff; }") ||
		!strings.Contains(css, "(forced-colors: none) and (prefers-contrast: no-preference)") ||
		strings.Contains(css, "scrollbar-width") || strings.Contains(css, "overflow:") {
		t.Fatalf("unexpected public scrollbar rules: %s", css)
	}
	if !strings.Contains(hooks, "wp_enqueue_style( 'my-site-scrollbar', get_theme_file_uri( 'studiora-scrollbar.css' )") ||
		strings.Contains(hooks, "add_editor_style( 'studiora-scrollbar.css' )") {
		t.Fatalf("expected public-only enqueue: %s", hooks)
	}
}
