package design

import (
	"testing"
)

// s6b returns the S5 document with every S6b field set: anchors, a map,
// YouTube and Vimeo embeds, a video ratio, rotation and an entrance
// animation, and the new element defaults.
func s6b(t *testing.T) Document {
	d := s5(t)
	home := &d.Pages[0]
	home.Nodes = append(home.Nodes,
		Node{Type: NodeGroup, Props: map[string]string{"anchor": "opening-hours", "animation": "rise", "animationDelay": "300"}, Children: []Node{
			{Type: NodeHeading, Props: map[string]string{"text": "Hours", "rotate": "-5", "rotate@desktop": "0"}},
		}},
		Node{Type: NodeMap, Props: map[string]string{"lat": "51.5074", "lng": "-0.1278", "zoom": "15", "label": "Our shop", "height": "320px", "anchor": "find-us"}},
		Node{Type: NodeEmbed, Props: map[string]string{"provider": "youtube", "video": "dQw4w9WgXcQ", "title": "Our bakery", "ratio": "16:9", "start": "30"}},
		Node{Type: NodeEmbed, Props: map[string]string{"provider": "vimeo", "video": "76979871", "title": "Kneading"}},
		Node{Type: NodeVideo, Props: map[string]string{"src": "assets/clip.webm", "ratio": "1:1"}},
	)
	// The same anchor may be used again in another scope (another page).
	d.Pages[1].Nodes = append(d.Pages[1].Nodes, Node{Type: NodeParagraph, Props: map[string]string{"text": "x", "anchor": "find-us"}})
	color := d.Tokens.Colors[0].Slug
	d.Tokens.Elements = map[string]map[string]string{
		"paragraph": {"lineHeight": "1.7"}, "quote": {"borderColor": color, "borderWidth": "4px"},
		"separator": {"color": color}, "list": {"padding": "1rem"}, "table": {"borderWidth": "1px"},
		"table-header": {"background": color},
	}
	return d
}

func TestS6bDocumentIsValid(t *testing.T) {
	if got := issues(t, s6b(t)); len(got) != 0 {
		t.Fatalf("valid S6b document refused: %v", got)
	}
}

func TestS6bRefusals(t *testing.T) {
	last := func(d *Document) *Node { return &d.Pages[0].Nodes[len(d.Pages[0].Nodes)-1] }
	find := func(d *Document, ty NodeType) *Node {
		for i := range d.Pages[0].Nodes {
			if d.Pages[0].Nodes[i].Type == ty {
				return &d.Pages[0].Nodes[i]
			}
		}
		t.Fatalf("no %s", ty)
		return nil
	}
	for name, tc := range map[string]struct {
		mut  func(*Document)
		want string
	}{
		"anchor not a slug": {func(d *Document) { find(d, NodeMap).Props["anchor"] = "Find us" }, `anchor must be a slug`},
		"anchor twice":      {func(d *Document) { find(d, NodeMap).Props["anchor"] = "opening-hours" }, `anchor "opening-hours" is already used in page:`},
		"anchor per device": {func(d *Document) { find(d, NodeMap).Props["anchor@tablet"] = "x" }, `"anchor" cannot differ per device`},
		"latitude":          {func(d *Document) { find(d, NodeMap).Props["lat"] = "91" }, `lat must be a latitude`},
		"longitude":         {func(d *Document) { find(d, NodeMap).Props["lng"] = "east" }, `lng must be a longitude`},
		"latitude NaN":      {func(d *Document) { find(d, NodeMap).Props["lat"] = "NaN" }, `lat must be a latitude`},
		"longitude NaN":     {func(d *Document) { find(d, NodeMap).Props["lng"] = "NaN" }, `lng must be a longitude`},
		"latitude Inf":      {func(d *Document) { find(d, NodeMap).Props["lat"] = "+Inf" }, `lat must be a latitude`},
		"zoom":              {func(d *Document) { find(d, NodeMap).Props["zoom"] = "20" }, `zoom must be a whole number from 1 to 19`},
		"map label":         {func(d *Document) { delete(find(d, NodeMap).Props, "label") }, `map needs "label"`},
		"map height":        {func(d *Document) { find(d, NodeMap).Props["height"] = "tall" }, `height must be a CSS length`},
		"youtube link":      {func(d *Document) { find(d, NodeEmbed).Props["video"] = "https://youtu.be/dQw4w9WgXcQ" }, `video must be a youtube video ID`},
		"vimeo id": {func(d *Document) {
			last(d).Type = NodeEmbed
			last(d).Props = map[string]string{"provider": "vimeo", "video": "abc", "title": "x"}
		}, `video must be a vimeo video ID`},
		"provider":            {func(d *Document) { find(d, NodeEmbed).Props["provider"] = "dailymotion" }, `"dailymotion" is not a valid provider`},
		"embed title":         {func(d *Document) { delete(find(d, NodeEmbed).Props, "title") }, `embed needs "title"`},
		"start":               {func(d *Document) { find(d, NodeEmbed).Props["start"] = "1:30" }, `start must be whole seconds`},
		"ratio":               {func(d *Document) { find(d, NodeVideo).Props["ratio"] = "21:9" }, `"21:9" is not a valid ratio`},
		"rotate range":        {func(d *Document) { find(d, NodeMap).Props["rotate"] = "200" }, `rotate must be whole degrees from -180 to 180`},
		"rotate unit":         {func(d *Document) { find(d, NodeMap).Props["rotate"] = "5deg" }, `rotate must be whole degrees`},
		"animation":           {func(d *Document) { find(d, NodeMap).Props["animation"] = "bounce" }, `"bounce"`},
		"animation delay":     {func(d *Document) { find(d, NodeMap).Props["animationDelay"] = "250" }, `"250"`},
		"unknown element key": {func(d *Document) { d.Tokens.Elements["marquee"] = map[string]string{"color": "x"} }, `marquee`},
	} {
		t.Run(name, func(t *testing.T) {
			d := s6b(t)
			tc.mut(&d)
			expectIssue(t, d, tc.want)
		})
	}
}
