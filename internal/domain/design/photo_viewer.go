package design

import "slices"

// A Group can open its photos large when a visitor clicks one, and let the
// visitor walk through the others. The words shown with a photo are the ones
// the page already has beside it, so they are written and translated once.

// PhotoViewers are the looks a viewer can have.
var PhotoViewers = []string{"panel", "wide", "toolbar", "simple"}

var viewerColors = []string{"viewerBackground", "viewerColor", "viewerAccent", "viewerMat"}

// PhotoViewer is the look of the viewer a Group's photos open in, or "".
func (n Node) PhotoViewer() string {
	if look := n.Prop("photoViewer"); n.Type == NodeGroup && slices.Contains(PhotoViewers, look) {
		return look
	}
	return ""
}

// OpensPhotos reports a Group whose photos open on a click.
func (n Node) OpensPhotos() bool { return n.PhotoViewer() != "" }

// OpensPhotos reports whether any Group in the design does.
func (d Document) OpensPhotos() bool { return d.anyDesignNode(Node.OpensPhotos, false) }

// ViewerColor reports a colour setting of a photo viewer.
func ViewerColor(key string) bool { return slices.Contains(viewerColors, key) }

func (n Node) usesPhotoViewer() bool {
	return n.Prop("photoViewer") != "" || n.Prop("viewerSign") != "" || n.Prop("viewerOriginal") != "" ||
		slices.ContainsFunc(viewerColors, func(key string) bool { return n.Prop(key) != "" })
}

func (v *validator) photoViewer(path string, n Node) {
	if n.Type != NodeGroup {
		return
	}
	for _, key := range viewerColors {
		if color := n.Prop(key); color != "" {
			if _, ok := v.doc.Tokens.Color(color); !ok {
				v.add(path, "%s must be a site palette token", key)
			}
		}
	}
	if n.Prop("photoViewer") == "" && n.usesPhotoViewer() {
		v.add(path, "viewer settings belong only to a group whose photos open")
	}
}
