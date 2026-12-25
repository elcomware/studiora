package design

import (
	"slices"
	"strings"
)

// Gradient is a node's backdrop gradient with colours already resolved by
// the target. Stops are whole percentages without the sign.
type Gradient struct {
	Type, Angle               string
	From, Via, To             string
	FromStop, ViaStop, ToStop string
}

// GradientImage is the CSS linear-gradient for two colours and an angle
// (default 180, top to bottom). It returns "" unless both colours are set.
func GradientImage(from, to, angle string) string {
	return Gradient{From: from, To: to, Angle: angle}.Image()
}

// Image is the gradient's CSS image, the same in every target. It returns ""
// unless the first and last colours are set.
func (g Gradient) Image() string {
	if g.From == "" || g.To == "" {
		return ""
	}
	head := "linear-gradient("
	if g.Type == "radial" {
		head = "radial-gradient(circle at center"
	} else if g.Angle == "" {
		head += "180deg"
	} else {
		head += g.Angle + "deg"
	}
	stops := []string{head, gradientStop(g.From, g.FromStop)}
	if g.Via != "" {
		stops = append(stops, gradientStop(g.Via, g.ViaStop))
	}
	return strings.Join(append(stops, gradientStop(g.To, g.ToStop)), ", ") + ")"
}

func gradientStop(color, percent string) string {
	if percent == "" {
		return color
	}
	return color + " " + percent + "%"
}

// olderGradientAngles are the angles every earlier build accepts.
var olderGradientAngles = []string{"0", "45", "90", "135", "180", "225", "270", "315"}

func needsGradientControls(base, value string) bool {
	switch base {
	case "gradientType", "gradientVia", "gradientFromStop", "gradientViaStop", "gradientToStop":
		return true
	case "gradientAngle":
		return !slices.Contains(olderGradientAngles, value)
	}
	return false
}
