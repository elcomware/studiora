package stylecss

// FooterRegionClass identifies the outer wrapper of a shared footer part, even
// if the semantic footer is inside the wrapper. In-page footers are unmarked.
const FooterRegionClass = "studiora-footer-region"

// The optional strips stay normal-flow siblings at the site's outer edges.
const (
	BeforeHeaderClass = "studiora-before-header"
	AfterFooterClass  = "studiora-after-footer"
)

// OuterStripFlowCSS suppresses only the default inter-block gap between a
// before-header strip and the next region, or before an after-footer strip.
// Authored spacing within those parts continues to work normally.
func OuterStripFlowCSS(shell string) string {
	return shell + " > ." + BeforeHeaderClass + " + *, " + shell + " > ." + AfterFooterClass + " { margin-block-start: 0; }\n"
}

// FooterFlowCSS fills the viewport only when primary content and a following
// footer are siblings. Grow the content rather than pinning the footer or
// changing the margins and gaps already authored between regions.
func FooterFlowCSS(shell, primary, viewportOffset string) string {
	selector := shell + ":has(> " + primary + " ~ :is(footer, ." + FooterRegionClass + "))"
	return selector + " { display: flex; flex-direction: column; min-block-size: calc(100vh - " + viewportOffset +
		"); min-block-size: calc(100dvh - " + viewportOffset + "); }\n" +
		selector + " > " + primary + " { flex: 1 0 auto; min-inline-size: 0; }\n"
}
