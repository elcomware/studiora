package stylecss

import (
	"maps"
	"strconv"
	"strings"

	"studiora/internal/domain/design"
)

// Classes of a chosen background. Its layer is the last child of the group:
// the still, the slides, the moving colours or the video, under any tint and
// texture. A CMS can change the choice, so every setting is written for each
// mode the group could be switched to.
const (
	BackgroundMedia   = "studiora-background-media"
	BackgroundPicture = "studiora-background-picture"
	BackgroundFlow    = "studiora-background-flow"
	BackgroundButton  = "studiora-background-button"
	// ColoursHost marks a group whose gradient moves instead of tinting.
	ColoursHost = "has-background-colours"
	// backgroundStill lets a CMS put another picture under the same tint.
	backgroundStill = "--studiora-background-still"
)

// backgroundFraming are the settings that place a picture in its box.
var backgroundFraming = []string{"backgroundSize", "backgroundWidth", "backgroundRepeat", "backgroundPosition", "backgroundInset", "backgroundAttachment"}

func changesBackground(props map[string]string) bool {
	for key, value := range props {
		if value != "" && BackgroundLayerProp(key) {
			return true
		}
	}
	return false
}

// chosenBackground writes the layers of a group that chooses its background,
// from the values in effect on one screen size.
func (o Options) chosenBackground(sel string, props map[string]string, write func(selector string, declarations []string)) {
	host := sel + "." + BackgroundVideoHost
	media := " > ." + BackgroundMedia + " > "

	// Block editors show the saved group, without the layer and its defaults.
	saved := maps.Clone(props)
	for key, value := range map[string]string{"backgroundSize": "cover", "backgroundPosition": "center", "backgroundRepeat": "no-repeat"} {
		if saved[key] == "" {
			saved[key] = value
		}
	}
	write(sel+":not(."+BackgroundVideoHost+")", o.backgroundDeclarations(saved))

	decorations := maps.Clone(props)
	delete(decorations, "backgroundImage")
	for _, key := range backgroundFraming {
		delete(decorations, key)
	}
	plain := maps.Clone(decorations)
	for _, key := range []string{"gradientFrom", "gradientVia", "gradientTo"} {
		delete(plain, key)
	}
	tinted, untinted := o.backgroundDeclarations(decorations), o.backgroundDeclarations(plain)
	if props["backgroundMode"] == design.BackgroundColours {
		tinted = untinted
	}
	write(host+"::before", tinted)
	if strings.Join(tinted, ";") != strings.Join(untinted, ";") {
		if len(untinted) == 0 {
			untinted = []string{"background-image: none"}
		}
		write(host+"."+ColoursHost+"::before", untinted)
	}

	picture := map[string]string{"backgroundImage": props["backgroundImage"], "backgroundMode": props["backgroundMode"]}
	write(sel+media+"."+BackgroundPicture+":first-child", o.backgroundDeclarations(picture))
	framing := map[string]string{"backgroundImage": "x"}
	for _, key := range backgroundFraming {
		framing[key] = props[key]
	}
	write(sel+media+"."+BackgroundPicture, o.backgroundDeclarations(framing)[1:])
	if position := props["backgroundPosition"]; position != "" {
		write(sel+media+"video", []string{"object-position: " + position})
	}
	if props["gradientFrom"] != "" && props["gradientTo"] != "" {
		via := props["gradientVia"]
		if via == "" {
			via = props["gradientTo"]
		}
		var colours []string
		for i, slug := range []string{props["gradientFrom"], via, props["gradientTo"]} {
			colours = append(colours, "--studiora-flow-"+strconv.Itoa(i+1)+": "+o.Vars.Color(slug))
		}
		write(sel+media+"."+BackgroundFlow, colours)
	}
}

// backgroundButtonRoom is the height of the play and pause button with its
// distance to the bottom edge and a little air above it.
const backgroundButtonRoom = "calc(clamp(.75rem, 2vw, 1.5rem) + 3.5rem)"

// BackgroundRoomRules keep a group's content clear of the play and pause
// button: its bottom padding is its own, or the button's room when that is
// more. They follow the group's other rules, and match when the background
// moves, also when a CMS chose so.
func (o Options) BackgroundRoomRules(b *strings.Builder, t design.Tokens, sel string, n design.Node) {
	if _, ok := n.BackgroundChoice(); !ok || strings.Contains(n.Props["advancedCss"], "padding") {
		return // an author's own CSS decides
	}
	for _, scope := range []struct {
		device design.Device
		media  string
	}{
		{"", ""}, {design.DeviceMobile, "(width < " + design.Breakpoints[0].MinWidth + ")"},
		{design.Breakpoints[0].Device, "(min-width: " + design.Breakpoints[0].MinWidth + ")"},
		{design.Breakpoints[1].Device, "(min-width: " + design.Breakpoints[1].MinWidth + ")"},
	} {
		padding := o.bottomPadding(t, n, scope.device)
		if padding == "" && scope.device != "" {
			continue
		}
		room := backgroundButtonRoom
		if padding != "" && padding != "0" {
			room = "max(" + padding + ", " + room + ")"
		}
		rule := sel + ":where(:has(> ." + BackgroundMedia + ":not(.is-" + design.BackgroundPicture + "))) { padding-bottom: " + room + "; }"
		if scope.media != "" {
			rule = "@media " + scope.media + " { " + rule + " }"
		}
		b.WriteString(rule + "\n")
	}
}

// bottomPadding is the bottom padding a group sets for one screen size.
func (o Options) bottomPadding(t design.Tokens, n design.Node, device design.Device) string {
	padding := ""
	for _, name := range []string{"padding", "paddingY", "paddingBottom"} {
		key := name
		if device != "" {
			key += "@" + string(device)
		}
		value := n.Props[key]
		if value == "" {
			continue
		}
		// Of a shorthand's sides the bottom is the third, or else the first.
		sides := strings.Fields(o.value(t, name, value))
		padding = sides[0]
		if len(sides) > 2 {
			padding = sides[2]
		}
	}
	return padding
}
