package cardfilter

import (
	"testing"

	"studiora/internal/domain/design"
)

func TestClassCarriesLabelsEveryEditorKeeps(t *testing.T) {
	group := design.Node{Type: design.NodeGroup, Props: map[string]string{"filterCards": "true", "filterAll": "Où ", "filterLabels": "A, É"}}
	if got, want := Class(group), "studiora-filter studiora-filter-all-4fc3b9 studiora-filter-label-41 studiora-filter-label-c389"; got != want {
		t.Errorf("class = %q, want %q", got, want)
	}
	if got := Class(design.Node{Type: design.NodeGroup}); got != "" {
		t.Errorf("an unfiltered group has %q", got)
	}
}

func TestAllLabelFollowsThePageLanguage(t *testing.T) {
	plain := design.Node{Type: design.NodeGroup}
	for language, want := range map[string]string{"": "All", "fr-FR": "Tout", "ar": "الكل", "de": "All"} {
		if got := AllLabel(plain, language); got != want {
			t.Errorf("%q = %q, want %q", language, got, want)
		}
	}
	if got := AllLabel(design.Node{Props: map[string]string{"filterAll": " Every one"}}, "fr"); got != "Every one" {
		t.Errorf("own word = %q", got)
	}
}
