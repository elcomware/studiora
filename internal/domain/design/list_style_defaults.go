package design

// ListStyleDefaults points only at catalog entries of the matching root kind.
// It never supplies content or changes the meaning of an existing node.
type ListStyleDefaults struct {
	Bullets string `json:"bullets,omitempty"`
	Numbers string `json:"numbers,omitempty"`
}

func (d *ListStyleDefaults) empty() bool {
	return d == nil || (d.Bullets == "" && d.Numbers == "")
}

func (v *validator) listStyleDefaults() {
	d := v.doc.ListStyleDefaults
	if d.empty() {
		return
	}
	if v.doc.Schema < ListStyleDefaultSchemaVersion {
		v.add("listStyleDefaults", "list style defaults require schema %d", ListStyleDefaultSchemaVersion)
		return
	}
	matches := func(id string, ordered bool) bool {
		for _, p := range v.doc.ListStyles {
			if p.ID == id && len(p.Levels) > 0 {
				root := p.Levels[0]
				if ordered {
					return root.Numbers != nil && root.Bullets == nil
				}
				return root.Bullets != nil && root.Numbers == nil
			}
		}
		return false
	}
	if d.Bullets != "" && !matches(d.Bullets, false) {
		v.add("listStyleDefaults.bullets", "choose a matching saved list style")
	}
	if d.Numbers != "" && !matches(d.Numbers, true) {
		v.add("listStyleDefaults.numbers", "choose a matching saved list style")
	}
}
