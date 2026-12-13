package design

// Batch S7 (ADR 0015): the canvas shows how posts look before any exist.
// Every target draws post fields in preview mode from these same sample
// posts, so the canvas looks alike whichever CMS is home. Exports never
// ship them.

// PreviewPosts is the canvas folder for posts: "<PreviewPosts>/" is drawn
// by the archive template and "<PreviewPosts>/<slug>/" by the single
// template, one per sample post. Page slugs cannot start with "_", so it
// never collides with a page.
const PreviewPosts = "_posts"

// SamplePost is one made-up post. It carries no image: post-image shows a
// neutral placeholder of the node's ratio, so preview makes no request.
type SamplePost struct {
	Slug       string
	Title      string
	Date       string // ISO 8601 date; targets format it for the site language
	Author     string
	Categories []string
	Excerpt    string
	Body       []string // paragraphs; the single template's content node shows them
}

// SamplePosts are the posts the canvas shows, newest first.
var SamplePosts = []SamplePost{
	{
		Slug: "a-new-season", Title: "A new season starts here", Date: "2026-03-14", Author: "Sam Writer",
		Categories: []string{"News"},
		Excerpt:    "What changes this season, what stays the same, and how to get the most from it.",
		Body: []string{
			"What changes this season, what stays the same, and how to get the most from it.",
			"Every season brings something new. This one brings longer days, fresh ideas and a few changes we are glad to share.",
		},
	},
	{
		Slug: "behind-the-scenes", Title: "Behind the scenes", Date: "2026-02-27", Author: "Alex Editor",
		Categories: []string{"Stories", "Team"},
		Excerpt:    "A look at the people and the work that you do not usually see.",
		Body: []string{
			"A look at the people and the work that you do not usually see.",
			"Good work is mostly quiet. Here is some of what happens before anything reaches you.",
		},
	},
	{
		Slug: "five-simple-tips", Title: "Five simple tips", Date: "2026-02-03", Author: "Sam Writer",
		Categories: []string{"Guides"},
		Excerpt:    "Small habits that make a big difference, explained in a few minutes.",
		Body: []string{
			"Small habits that make a big difference, explained in a few minutes.",
			"One: start early. Two: keep it simple. Three: ask for help. Four: take breaks. Five: share what you learn.",
		},
	},
}
