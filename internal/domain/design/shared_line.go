package design

import (
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"maps"
	"slices"
	"strings"
)

type sharedLineAppearance struct{ Style, Thickness, Token, Fixed string }

type sharedLineEditPlan struct {
	id            string
	before, after sharedLineAppearance
	uses          map[string][32]byte
}

func validSharedLineAppearance(t Tokens, a sharedLineAppearance) bool {
	if !slices.Contains(dividerStyles, a.Style) || (a.Token != "" && a.Fixed != "") {
		return false
	}
	if a.Token != "" {
		if _, ok := t.Color(a.Token); !ok {
			return false
		}
	}
	if a.Fixed != "" && !ValidDividerColor(a.Fixed) {
		return false
	}
	return a.Thickness == "" || t.checkStyle("borderWidth", StyleProps["borderWidth"], a.Thickness) == ""
}

func matchesSharedLineAppearance(n Node, before sharedLineAppearance) bool {
	if n.Type != NodeSeparator || n.Prop("dividerKind") != "line" || len(n.Children) != 0 {
		return false
	}
	if (sharedLineAppearance{n.Prop("dividerStyle"), n.Prop("borderWidth"), n.Prop("color"), n.Prop("dividerFixedColor")}) != before {
		return false
	}
	for key, val := range n.Props {
		if val == "" {
			continue
		}
		base, _, responsive := strings.Cut(key, "@")
		if base == "borderColor" || base == "advancedCss" ||
			(responsive && slices.Contains([]string{"dividerStyle", "borderWidth", "dividerFixedColor", "color"}, base)) {
			return false
		}
	}
	return true
}

var errSharedDividerChanged = errors.New("shared divider style or one of its linked placements changed")

func planSharedLineEdit(d Document, id string, before, after sharedLineAppearance) (sharedLineEditPlan, error) {
	p := sharedLineEditPlan{id: id, before: before, after: after, uses: make(map[string][32]byte)}
	if !slugRe.MatchString(id) || !validSharedLineAppearance(d.Tokens, before) || !validSharedLineAppearance(d.Tokens, after) {
		return sharedLineEditPlan{}, errSharedDividerChanged
	}
	valid := true
	walkDividerPlacements(d, func(path string, n Node) (Node, bool) {
		if n.Prop("dividerStyleRef") != id {
			return n, false
		}
		if !matchesSharedLineAppearance(n, before) {
			valid = false
			return n, false
		}
		bytes, err := json.Marshal(n)
		if err != nil {
			valid = false
			return n, false
		}
		p.uses[path] = sha256.Sum256(bytes)
		return n, false
	})
	if !valid {
		return sharedLineEditPlan{}, errSharedDividerChanged
	}
	return p, nil
}

func applySharedLineEdit(d Document, p sharedLineEditPlan) (Document, error) {
	current, err := planSharedLineEdit(d, p.id, p.before, p.after)
	if err != nil || !maps.Equal(current.uses, p.uses) {
		return d, errSharedDividerChanged
	}
	next := walkDividerPlacements(d, func(path string, n Node) (Node, bool) {
		if _, ok := p.uses[path]; !ok {
			return n, false
		}
		n.Props = maps.Clone(n.Props)
		for key, value := range map[string]string{"dividerStyle": p.after.Style, "borderWidth": p.after.Thickness,
			"color": p.after.Token, "dividerFixedColor": p.after.Fixed} {
			if value == "" {
				delete(n.Props, key)
			} else {
				n.Props[key] = value
			}
		}
		return n, true
	})
	return next, nil
}

func walkDividerPlacements(d Document, visit func(string, Node) (Node, bool)) Document {
	var walk func(string, []Node) ([]Node, bool)
	walk = func(scope string, nodes []Node) ([]Node, bool) {
		var copied []Node
		for i, n := range nodes {
			path := fmt.Sprintf("%s/%d", scope, i)
			updated, changed := visit(path, n)
			children, changedChildren := walk(path, updated.Children)
			if changed || changedChildren {
				if copied == nil {
					copied = slices.Clone(nodes)
				}
				updated.Children = children
				copied[i] = updated
			}
		}
		if copied == nil {
			return nodes, false
		}
		return copied, true
	}
	pages, parts, templates, held := false, false, false, false
	for i, root := range d.Pages {
		if updated, ok := walk("page:"+root.ID, root.Nodes); ok {
			if !pages {
				d.Pages = slices.Clone(d.Pages)
				pages = true
			}
			d.Pages[i].Nodes = updated
		}
	}
	for i, root := range d.Parts {
		if updated, ok := walk("part:"+root.ID, root.Nodes); ok {
			if !parts {
				d.Parts = slices.Clone(d.Parts)
				parts = true
			}
			d.Parts[i].Nodes = updated
		}
	}
	for i, root := range d.Templates {
		if updated, ok := walk("template:"+root.ID, root.Nodes); ok {
			if !templates {
				d.Templates = slices.Clone(d.Templates)
				templates = true
			}
			d.Templates[i].Nodes = updated
		}
	}
	for i, root := range d.EditorTray {
		if updated, ok := walk("held:"+root.ID, []Node{root.Body}); ok {
			if !held {
				d.EditorTray = slices.Clone(d.EditorTray)
				held = true
			}
			d.EditorTray[i].Body = updated[0]
		}
	}
	return d
}

func stripDividerStyleReferences(d Document) Document {
	return walkDividerPlacements(d, func(_ string, n Node) (Node, bool) {
		if n.Prop("dividerStyleRef") == "" {
			return n, false
		}
		n.Props = maps.Clone(n.Props)
		delete(n.Props, "dividerStyleRef")
		return n, true
	})
}

// PortableDividerCopy detaches project-local links at a cross-project
// boundary. An explicit palette choice is snapshotted as a literal rather
// than leaving a colour reference into a different project's palette.
func (n Node) PortableDividerCopy(tokens Tokens) Node {
	out, _ := n.portableDividerCopy(tokens)
	return out
}

func (n Node) portableDividerCopy(tokens Tokens) (Node, bool) {
	var children []Node
	for i, child := range n.Children {
		if next, changed := child.portableDividerCopy(tokens); changed {
			if children == nil {
				children = slices.Clone(n.Children)
			}
			children[i] = next
		}
	}
	if children != nil {
		n.Children = children
	}
	if n.Prop("dividerStyleRef") == "" {
		return n, children != nil
	}
	n.Props = maps.Clone(n.Props)
	fixed := n.Prop("dividerFixedColor")
	if fixed == "" {
		if token, ok := tokens.Color(n.Prop("color")); ok {
			fixed = OpaqueHex(token.Value)
		}
	}
	delete(n.Props, "dividerStyleRef")
	delete(n.Props, "color")
	if ValidDividerColor(fixed) {
		n.Props["dividerFixedColor"] = fixed
	}
	return n, true
}
