package design

import "strings"

// The caption stays a native figcaption. Only its visual placement changes.
func (n Node) HasPhotoLabelPreference() bool {
	return n.Type == NodeImage && (n.Prop("captionPlacement") != "" || n.Prop("captionTone") != "")
}

func (n Node) PhotoLabel() bool {
	return n.Type == NodeImage && n.Prop("captionPlacement") == "overlay" &&
		strings.TrimSpace(n.Prop("caption")) != ""
}

func (d Document) UsesPhotoLabels() bool {
	return d.Schema >= PhotoLabelSchemaVersion && d.anyDesignNode(Node.PhotoLabel, false)
}
