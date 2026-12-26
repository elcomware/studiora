package targetcoverage

import (
	"slices"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestPublishedPageListCompatibilityIsHonest(t *testing.T) {
	for _, target := range registeredTargets(t) {
		info := target.Info()
		t.Run(info.ID, func(t *testing.T) {
			src := source(t)
			nodePath := placeVocabulary(src.Design, design.Node{Type: design.NodePublishedPageList, Props: map[string]string{"pageListLimit": "6", "pageListEmpty": "Published-only empty sentinel"}})
			*src.Design = src.Design.ForWrite()
			issues := compatibility(target, src)
			cap, found := ports.Capability{}, false
			for _, x := range info.Capabilities {
				if x.Feature == "node.published-page-list" {
					cap, found = x, true
					break
				}
			}
			hasOmission := slices.ContainsFunc(issues, func(issue design.Issue) bool {
				return issue.Path == nodePath && issue.Code == "published-page-list-unsupported" && issue.Disposition == "omitted" && strings.Contains(issue.Message, "published-page") && !issue.Blocking
			})
			if info.ID == "html" {
				if !found || cap.Support != ports.CapabilityNative || hasOmission {
					t.Fatalf("wrong static handling %#v %v", cap, issues)
				}
				return
			}
			if info.ID == "drupal" {
				frozen := slices.ContainsFunc(issues, func(issue design.Issue) bool {
					return issue.Path == nodePath && issue.Disposition == "fallback" && issue.Message == cap.Note
				})
				if !found || cap.Support != ports.CapabilityEmulated || !frozen || !strings.Contains(compiledPage(t, target, compile(t, target, src), src.Slug), "published-page-list") {
					t.Fatalf("Drupal must carry the list and say it does not follow later pages: %#v %v", cap, issues)
				}
				return
			}
			if !found || cap.Support != ports.CapabilityNone || !hasOmission {
				t.Fatalf("missing exact nonblocking omission %#v %v", cap, issues)
			}
			out := compile(t, target, src)
			for _, file := range out.files {
				if strings.Contains(string(file), "Published-only empty sentinel") {
					t.Fatal("unsupported content leaked into the output")
				}
			}
		})
	}
}
