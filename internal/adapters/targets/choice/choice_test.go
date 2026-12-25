package choice

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestChoiceCarriesItsOptions(t *testing.T) {
	option := func(chosen string) design.Node {
		return design.Node{Type: design.NodeChoiceOption, Props: map[string]string{"text": "A", "chosen": chosen}}
	}
	n := design.Node{Type: design.NodeChoice, Props: map[string]string{"choiceStyle": "marks", "choiceWidth": "full", "choiceLabel": "hidden"}, Children: []design.Node{option(""), option("true")}}
	if got := Classes(n); got != "studiora-choice is-choice-marks is-choice-full is-choice-unlabelled" {
		t.Errorf("classes = %q", got)
	}
	if Picked(n) != 1 || Picked(design.Node{Children: []design.Node{option("")}}) != -1 {
		t.Error("only a marked option is picked before a visitor picks one")
	}
	css := CSS("ink", "paper")
	if strings.Contains(css, "$") || !strings.Contains(css, "color: paper") {
		t.Error("the target's names are missing from the CSS")
	}
	for _, class := range []string{groupClass, Label, Options, Option} {
		if !strings.Contains(css, "."+class) || !strings.Contains(JS, class) {
			t.Errorf("the script and the CSS disagree on %s", class)
		}
	}
	for _, class := range []string{Chosen, Sends, NamePrefix, ValuePrefix} {
		if !strings.Contains(JS, class) {
			t.Errorf("the script does not read %s", class)
		}
	}
}
