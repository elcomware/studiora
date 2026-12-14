package ports

// CanvasRenderer is implemented by the canonical canvas target. It renders
// one in-memory view without compiling the site's exports or persisting it.
type CanvasRenderer interface {
	RenderCanvas(src Source, pageID, view string) (CanvasFrame, error)
}

// CanvasFrame carries only the content/style of a read-only canvas document.
// The editor owns the document's origin, script policy and navigation.
type CanvasFrame struct {
	Body      string `json:"body"`
	CSS       string `json:"css"`
	CustomCSS string `json:"customCss"`
	Class     string `json:"class"`
	Language  string `json:"language"`
	Direction string `json:"direction"`
}
