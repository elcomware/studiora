package design

import (
	"strings"
	"testing"
)

func TestPhotoViewer(t *testing.T) {
	doc := func(props map[string]string) Document {
		d := load(t, "simple")
		d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeGroup, Props: props, Children: []Node{{Type: NodeImage, Props: map[string]string{"src": "assets/a.jpg"}}}})
		return d.ForWrite()
	}
	good := doc(map[string]string{"photoViewer": "wide", "viewerSign": "true", "viewerOriginal": "true"})
	if err := good.Validate(); err != nil || !good.OpensPhotos() || good.Schema < AuthoringControlsSchemaVersion {
		t.Fatalf("schema %d, %v", good.Schema, err)
	}
	for want, props := range map[string]map[string]string{
		"photoViewer":            {"photoViewer": "cinema"},
		"site palette token":     {"photoViewer": "panel", "viewerColor": "#123456"},
		"viewer settings belong": {"viewerSign": "true"},
		"viewerOriginal":         {"photoViewer": "panel", "viewerOriginal": "yes"},
	} {
		d := doc(props)
		if err := d.Validate(); err == nil || !strings.Contains(err.Error(), want) {
			t.Errorf("%v: %v", props, err)
		}
	}
}

func TestFilteredByButtons(t *testing.T) {
	show := Node{Type: NodeButton, Props: map[string]string{"text": "Rooms", "filterShow": "Rooms"}}
	filter := Node{Type: NodeGroup, Props: map[string]string{"filterCards": "true"}}
	section := func(children ...Node) Node { return Node{Type: NodeGroup, Children: children} }
	nodes := []Node{section(section(show), filter), section(filter)}
	for _, c := range []struct {
		at   []int
		want bool
	}{{[]int{0, 1}, true}, {[]int{1, 0}, false}} {
		if got := FilteredByButtons(nodes, c.at); got != c.want {
			t.Errorf("%v = %v", c.at, got)
		}
	}
	if !FilteredByButtons([]Node{show, filter}, []int{1}) {
		t.Error("a button beside the group is not found")
	}
}
