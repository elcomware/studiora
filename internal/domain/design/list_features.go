package design

import "strings"

func (n Node) FeatureListWanted() bool {
	return n.Type == NodeList && n.Prop("featureList") == "true"
}

// Numbering and inline separators take precedence over saved feature intent.
// Switching back restores it without rewriting the authored list.
func (n Node) FeatureListActive() bool {
	return n.FeatureListWanted() && n.Prop("ordered") != "true" && n.ListInlineSeparator() == ""
}

func (n Node) FeatureState() string {
	if n.Type != NodeListItem {
		return ""
	}
	switch s := n.Prop("featureState"); s {
	case "included", "excluded", "partial":
		return s
	default:
		return ""
	}
}

func (n Node) HasFeatureState() bool { return n.FeatureState() != "" }

func (d Document) usesFeatureLists(includePrivate bool) bool {
	return d.anyDesignNode(func(n Node) bool { return n.FeatureListWanted() || n.HasFeatureState() }, includePrivate)
}

var featureStatusText = map[string][3]string{
	"en": {"Included", "Not included", "Partly included"},
	"fr": {"Inclus", "Non inclus", "Partiellement inclus"},
	"es": {"Incluido", "No incluido", "Incluido en parte"},
	"pt": {"Incluído", "Não incluído", "Parcialmente incluído"},
	"ar": {"مشمول", "غير مشمول", "مشمول جزئيًا"},
}

// FeatureStatusText returns author-facing semantics independently of marker
// styling. The locale belongs to the exported page, not the editor.
func (n Node) FeatureStatusText(locale string) string {
	key, _, _ := strings.Cut(locale, "-")
	labels, ok := featureStatusText[strings.ToLower(key)]
	if !ok {
		labels = featureStatusText["en"]
	}
	switch n.FeatureState() {
	case "included":
		return labels[0]
	case "excluded":
		return labels[1]
	case "partial":
		return labels[2]
	}
	return ""
}

func (d Document) UsesFeatureStates() bool {
	return d.Schema >= FeatureListSchemaVersion && d.usesFeatureLists(false)
}
