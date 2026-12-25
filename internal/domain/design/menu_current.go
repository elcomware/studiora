package design

// MenuCurrentSections names, for each page a menu links to, the top-level item
// under which that page counts as the current one. A page can sit in several
// sections, and marking them all would not tell a visitor where they are. The
// page its author says it belongs to decides, then the page's own top-level
// item, then the first section that lists it.
func (d Document) MenuCurrentSections(items []MenuItem) map[string]int {
	sections := map[string]int{}
	ranks := map[string]int{}
	for i, top := range items {
		anyMenuItem([]MenuItem{top}, func(it MenuItem) bool {
			if it.Page == "" || it.Anchor != "" {
				return false
			}
			page, _ := d.Page(it.Page)
			rank := 1
			switch {
			case page.BelongsTo != "" && page.BelongsTo == top.Page:
				rank = 3
			case top.Page == it.Page && top.Anchor == "":
				rank = 2
			}
			if rank > ranks[it.Page] {
				ranks[it.Page], sections[it.Page] = rank, i
			}
			return false
		})
	}
	for _, page := range d.Pages {
		if _, listed := sections[page.ID]; !listed || page.BelongsTo == "" {
			continue
		}
		// The section it belongs to need not list the page.
		for i, top := range items {
			if top.Page == page.BelongsTo && top.Anchor == "" {
				sections[page.ID] = i
				break
			}
		}
	}
	return sections
}
