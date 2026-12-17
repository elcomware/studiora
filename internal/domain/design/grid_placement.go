package design

import "fmt"

type GridSlot struct {
	Row, Column   int
	Rows, Columns int
	Covered       bool
}

func (n Node) hasExplicitGridSpan() bool {
	return n.Prop("gridColumnSpan") != "" || n.Prop("gridRowSpan") != ""
}

func (d Document) hasExplicitGridPlacement() bool {
	return d.anyDesignNode(Node.hasExplicitGridSpan, true)
}

// UsesSpannedGrid gates placement CSS in public output without visiting
// every node of ordinary version-one or version-two documents.
func (d Document) UsesSpannedGrid() bool {
	if d.Schema < GridPlacementSchemaVersion {
		return false
	}
	return d.anyDesignNode(func(n Node) bool { return n.SpannedGridPlacement() != nil }, false)
}

func (d Document) anyDesignNode(predicate func(Node) bool, private bool) bool {
	var contains func([]Node) bool
	contains = func(nodes []Node) bool {
		for _, n := range nodes {
			if predicate(n) || contains(n.Children) {
				return true
			}
		}
		return false
	}
	for _, p := range d.Pages {
		if contains(p.Nodes) {
			return true
		}
	}
	for _, p := range d.Parts {
		if contains(p.Nodes) {
			return true
		}
	}
	for _, t := range d.Templates {
		if contains(t.Nodes) {
			return true
		}
	}
	if private {
		for _, entry := range d.EditorTray {
			if contains([]Node{entry.Body}) {
				return true
			}
		}
	}
	return false
}

// GridCellVacant identifies a default empty placeholder; a label, anchor,
// style, or child keeps the cell authored even if it has no visible text.
func (n Node) GridCellVacant() bool {
	return n.Type == NodeGroup && n.Prop("gridCell") == "true" &&
		len(n.Props) == 1 && len(n.Children) == 0
}

// SpannedGridPlacement returns logical positions only for a validated grid
// with a nontrivial desktop span. Ordinary grids keep their existing output.
func (n Node) SpannedGridPlacement() []GridSlot {
	if _, _, ok := n.GridSize(); !ok {
		return nil
	}
	for _, child := range n.Children {
		if child.hasExplicitGridSpan() {
			pos, err := n.GridPlacement()
			if err == nil {
				for _, slot := range pos {
					if slot.Rows > 1 || slot.Columns > 1 {
						return pos
					}
				}
			}
			break
		}
	}
	return nil
}

func gridSpan(raw string) (int, bool) {
	if raw == "" {
		return 1, true
	}
	return gridDimension(raw)
}

// GridPlacement projects the existing row-major cells without modifying the
// document. Coordinates are logical and one-based, matching CSS Grid lines.
func (n Node) GridPlacement() ([]GridSlot, error) {
	columns, rows, ok := n.GridSize()
	if !ok {
		return nil, fmt.Errorf("placement needs a grid with validated dimensions")
	}
	if len(n.Children) != columns*rows {
		return nil, fmt.Errorf("grid requires %d cells for placement", columns*rows)
	}
	out := make([]GridSlot, len(n.Children))
	for i, cell := range n.Children {
		if cell.Type != NodeGroup || cell.Prop("gridCell") != "true" {
			return nil, fmt.Errorf("grid placement requires marked cells")
		}
		rowSpan, rowsOK := gridSpan(cell.Prop("gridRowSpan"))
		colSpan, colsOK := gridSpan(cell.Prop("gridColumnSpan"))
		r, c := i/columns+1, i%columns+1
		if !rowsOK || !colsOK {
			return nil, fmt.Errorf("span at row %d, column %d must be a whole number between 1 and 12", r, c)
		}
		if r+rowSpan-1 > rows || c+colSpan-1 > columns {
			return nil, fmt.Errorf("span at row %d, column %d extends outside the grid", r, c)
		}
		out[i] = GridSlot{Row: r, Column: c, Rows: rowSpan, Columns: colSpan}
	}
	for _, anchor := range out {
		for row := anchor.Row; row < anchor.Row+anchor.Rows; row++ {
			for col := anchor.Column; col < anchor.Column+anchor.Columns; col++ {
				if row == anchor.Row && col == anchor.Column {
					continue
				}
				next := (row-1)*columns + col - 1
				cell := n.Children[next]
				if out[next].Covered || !cell.GridCellVacant() {
					return nil, fmt.Errorf("covered slot at row %d, column %d is not an available blank cell", row, col)
				}
				out[next].Covered = true
			}
		}
	}
	return out, nil
}
