package design

import (
	"slices"
	"strconv"
	"strings"
)

// A group's background choice (schema 28): what lies behind its content. The
// settings of the other choices stay in the document, so switching back loses
// nothing. backgroundImage is the picture, the first slide, and what visitors
// see while a video loads or when they prefer less motion.
const (
	BackgroundPicture   = "picture"
	BackgroundSlideshow = "slideshow"
	BackgroundColours   = "colours"
	BackgroundVideo     = "video"
)

// BackgroundModes are the choices, in the order Studio offers them.
var BackgroundModes = []string{BackgroundPicture, BackgroundSlideshow, BackgroundColours, BackgroundVideo}

// MoreBackgroundImages are the slides after backgroundImage.
var MoreBackgroundImages = []string{"backgroundImage2", "backgroundImage3", "backgroundImage4", "backgroundImage5", "backgroundImage6"}

const (
	defaultBackgroundSeconds = 6
	minBackgroundSeconds     = 3
	maxBackgroundSeconds     = 30
)

// BackgroundChoiceProp reports a content prop of the background choice.
func BackgroundChoiceProp(key string) bool {
	return key == "backgroundMode" || key == "backgroundSeconds" || key == "backgroundButton" || slices.Contains(MoreBackgroundImages, key)
}

// BackgroundChoice is what lies behind a group's content.
type BackgroundChoice struct {
	Mode string
	// Slides are the pictures after the first.
	Slides  []string
	Video   string
	Seconds int
	// Button places the play and pause button on the bottom edge: "" (end),
	// "center" or "start".
	Button string
}

// Moves reports a background visitors can pause.
func (c BackgroundChoice) Moves() bool {
	return c.Mode == BackgroundColours || c.Mode == BackgroundSlideshow && len(c.Slides) > 0 || c.Mode == BackgroundVideo && c.Video != ""
}

// BackgroundChoice returns a group's chosen background; ok is false when it
// has only ordinary style properties.
func (n Node) BackgroundChoice() (choice BackgroundChoice, ok bool) {
	mode := n.Prop("backgroundMode")
	if n.Type != NodeGroup || mode == "" {
		return BackgroundChoice{}, false
	}
	choice = BackgroundChoice{Mode: mode, Seconds: defaultBackgroundSeconds, Button: n.Prop("backgroundButton"), Video: n.Prop("backgroundVideo")}
	for _, key := range MoreBackgroundImages {
		if picture := n.Prop(key); picture != "" {
			choice.Slides = append(choice.Slides, picture)
		}
	}
	if seconds, err := strconv.Atoi(n.Prop("backgroundSeconds")); err == nil {
		choice.Seconds = seconds
	}
	return choice, true
}

// ChoosesBackground reports whether any group in the design does.
func (d Document) ChoosesBackground() bool {
	return d.anyDesignNode(func(n Node) bool { _, ok := n.BackgroundChoice(); return ok }, false)
}

func (n Node) usesBackgroundChoice() bool {
	for key, value := range n.Props {
		if value != "" && BackgroundChoiceProp(key) {
			return true
		}
	}
	return false
}

func (v *validator) backgroundChoice(path string, n Node) {
	if n.Type != NodeGroup {
		return
	}
	for _, key := range MoreBackgroundImages {
		if picture := n.Prop(key); picture != "" {
			if message := v.doc.Tokens.checkStyle(key, StyleProp{Kind: KindImage}, picture); message != "" {
				v.add(path, "%s", message)
			}
		}
	}
	if value := n.Prop("backgroundSeconds"); value != "" {
		seconds, err := strconv.Atoi(value)
		if err != nil || strings.TrimLeft(value, "0123456789") != "" || seconds < minBackgroundSeconds || seconds > maxBackgroundSeconds {
			v.add(path, "backgroundSeconds must be a whole number from %d to %d, got %q", minBackgroundSeconds, maxBackgroundSeconds, value)
		}
	}
}
