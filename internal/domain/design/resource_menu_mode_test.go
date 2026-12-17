package design

import (
	"strings"
	"testing"
)

func TestResourceMenuModeRequiresAndPreservesSchemaNine(t *testing.T) {
	d := load(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeMenu, Props: map[string]string{
		"menu": d.Menus[0].ID, "menuDisplay": "resources", "overlay": "always", "submenu": "mega", "orientation": "vertical",
	}})
	if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "resource menu requires schema 9") {
		t.Fatalf("new mode must not save without its version: %v", err)
	}
	ready := d.ForWrite()
	if ready.Schema != 9 || ready.Validate() != nil || ready.CheckReadableSchema() != nil || !ready.UsesResourceMenus() {
		t.Fatalf("resource projection cannot be saved: %d %v", ready.Schema, ready.Validate())
	}
	n := ready.Pages[0].Nodes[len(ready.Pages[0].Nodes)-1]
	delete(n.Props, "menuDisplay")
	if again := ready.ForWrite(); again.Schema != 9 || again.Validate() != nil || again.UsesResourceMenus() || n.Prop("overlay") != "always" || n.Prop("submenu") != "mega" || n.Prop("orientation") != "vertical" {
		t.Fatalf("switching back lost the old menu settings or version: %#v; %v", n, again.Validate())
	}
}
