package targetcoverage

import (
	"slices"
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestEveryRegisteredTargetNamesUnfinishedMediaAndNeverEmitsABrokenSource(t *testing.T) {
	for _, target := range registeredTargets(t) {
		t.Run(target.Info().ID, func(t *testing.T) {
			src := source(t)
			src.Live = false
			src.Design.Pages[0].Nodes = []design.Node{{Type: design.NodeImage, Props: map[string]string{"src": "https://"}}}
			src.Design.Pages = append(src.Design.Pages, design.Page{
				ID: "unfinished", Slug: "unfinished", Title: "Unfinished page", Status: design.PageDraft,
				Nodes: []design.Node{{Type: design.NodeEmbed, Props: map[string]string{"provider": "vimeo", "title": "Interview"}}},
			})
			found := compatibility(target, src)
			// A theme that does not install this page can safely export;
			// every other destination must ask the author to finish it.
			blocks := !reported(target, src, "page:home", "")
			if !slices.ContainsFunc(found, func(issue design.Issue) bool {
				return issue.Path == "page:home/0" && issue.Code == "missing-picture" && issue.Blocking == blocks
			}) {
				t.Fatalf("incorrect report for the unfinished published picture: %v", found)
			}
			if !slices.ContainsFunc(found, func(issue design.Issue) bool {
				return issue.Path == "page:unfinished/0" && issue.Code == "missing-video-link" && !issue.Blocking
			}) {
				t.Fatalf("draft placeholders should be named without preventing an export: %v", found)
			}
			out := compile(t, target, src)
			for _, unwanted := range []string{`src=""`, `src="https://"`, "data-studiora-placeholder", "Paste the link of your video."} {
				if strings.Contains(out.markup, unwanted) {
					t.Errorf("compiled visitor content leaked %q", unwanted)
				}
			}
		})
	}
}
