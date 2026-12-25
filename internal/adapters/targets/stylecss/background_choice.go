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
