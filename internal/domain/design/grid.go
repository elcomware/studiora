package design

import "strconv"

// GridLimit caps both axes across the authoring and portable document models.
const GridLimit = 12

func gridDimension(raw string) (int, bool) {
	n, err := strconv.Atoi(raw)
	return n, err == nil && n >= 1 && n <= GridLimit && strconv.Itoa(n) == raw
}

// GridSize returns the validated dimensions in CSS column and row order.
func (n Node) GridSize() (columns, rows int, ok bool) {
	if n.Type != NodeGroup || n.Prop("layout") != "grid" {
		return 0, 0, false
	}
	columns, colsOK := gridDimension(n.Prop("gridColumns"))
	rows, rowsOK := gridDimension(n.Prop("gridRows"))
	return columns, rows, colsOK && rowsOK
}

func (v *validator) grid(path string, n Node) {
	if n.Prop("gridFollowParentColumns") != "" {
		if _, _, ok := n.GridSize(); !ok {
			v.add(path, "following parent columns belongs only to a grid")
		}
		if v.doc.Schema < GridFollowSchemaVersion {
			v.add(path, "following parent columns requires schema %d", GridFollowSchemaVersion)
		}
	}
	if n.hasExplicitGridSpan() {
		if !v.parentGrid || n.Prop("gridCell") != "true" {
			v.add(path, "grid geometry belongs only to a marked cell inside a grid")
		}
		if v.doc.Schema < GridPlacementSchemaVersion {
			v.add(path, "grid geometry requires schema %d", GridPlacementSchemaVersion)
		}
	}
	if n.Prop("gridCell") == "true" && !v.parentGrid {
		v.add(path, "gridCell belongs only inside a grid")
	}
	if n.Prop("layout") != "grid" {
		if n.Prop("gridColumns") != "" || n.Prop("gridRows") != "" {
			v.add(path, "gridColumns and gridRows belong only to a grid")
		}
		return
	}
	columns, colsOK := gridDimension(n.Prop("gridColumns"))
	rows, rowsOK := gridDimension(n.Prop("gridRows"))
	if !colsOK {
		v.add(path, "gridColumns must be a whole number from 1 to 12")
	}
	if !rowsOK {
		v.add(path, "gridRows must be a whole number from 1 to 12")
	}
	if colsOK && rowsOK && len(n.Children) != columns*rows {
		v.add(path, "grid must contain %d editable cells", columns*rows)
	}
	for _, child := range n.Children {
		if child.Type != NodeGroup || child.Prop("gridCell") != "true" {
			v.add(path, "grid may only contain marked Group cells")
			break
		}
	}
	for _, child := range n.Children {
		if child.hasExplicitGridSpan() {
			if _, err := n.GridPlacement(); err != nil {
				v.add(path, "%v", err)
			} else if n.SpannedGridPlacement() != nil && (n.Prop("imageTextLayout") != "" || n.Prop("galleryLayout") != "" || n.Prop("pricingData") != "") {
				v.add(path, "explicit grid spans cannot combine with an image, gallery or pricing layout on the same group")
			}
			break
		}
	}
}
