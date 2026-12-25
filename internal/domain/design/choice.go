package design

import (
	"regexp"
	"slices"
)

// An answer's name and value travel in a link's address, and in class names
// where a target has no attribute for them.
var (
	choiceNameRe  = regexp.MustCompile(`^[A-Za-z][A-Za-z0-9_-]{0,39}$`)
	choiceValueRe = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9_.-]{0,39}$`)
)

// WordPress reads these from any address to pick what a page shows, so a
// link carrying one as an answer would open the wrong page.
var choiceReserved = []string{
	"attachment", "author", "cat", "category", "day", "error", "feed", "hour", "m", "minute", "monthnum", "name", "order",
	"orderby", "p", "page", "paged", "pagename", "post", "post_type", "preview", "s", "search", "second", "tag", "taxonomy", "term", "type", "w", "year",
}

func (v *validator) choice(path string, n Node) {
	switch n.Type {
	case NodeChoice:
		picked := 0
		for _, option := range n.Children {
			if option.Prop("chosen") == "true" {
				picked++
			}
		}
		if picked > 1 {
			v.add(path, "only one option of a choice can be picked at first")
		}
		if len(n.Children) < 2 {
			v.add(path, "a choice needs at least two options")
		}
		name := n.Prop("choiceName")
		if name != "" && !choiceNameRe.MatchString(name) {
			v.add(path, "a choice's name in links must be a word like frequency, got %q", name)
		}
		if slices.Contains(choiceReserved, name) {
			v.add(path, "websites use %q in addresses themselves, so a choice needs another name in links", name)
		}
	case NodeChoiceOption:
		if value := n.Prop("value"); value != "" && !choiceValueRe.MatchString(value) {
			v.add(path, "an option's value in links must be a word or number like 25, got %q", value)
		}
	}
}
