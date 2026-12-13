# 0010: Design token styling defaults in the canvas and live site

**Context.** Both targets receive the same design, but the HTML stylesheet
and WordPress Global Styles left different properties to their respective
defaults. A starter could change typeface and button shape between editing
and previewing.

**Decision.** The HTML stylesheet and WordPress theme.json assign the same
styling roles to schema 1 tokens. Body, paragraph, navigation and buttons use
the base font and the `medium` size. The site title uses the base font and
the `large` size regardless of heading level. Headings use the heading font
when set and the base font otherwise. H1 uses `huge` or `large`, H2 uses
`large`, H3 through H5 use `medium` and H6 uses `small`. Legacy designs
without those presets resolve to 1rem for medium, 1.5rem for large, and
0.875rem for small. WordPress uses the declared sizes without fluid scaling.

Links inherit the current text color, including inside groups with their own
palette color. Filled buttons invert the base text and background colors,
while outlined buttons inherit the surrounding text color. Both targets
declare a 4px radius, a 2px border and 0.6em by 1.2em padding. Flow and
row/stack layouts use a 1.5rem default gap, columns use 2rem, navigation uses
1rem, and an explicit group gap overrides its default. Constrained layouts
use the design's content width. Both targets preserve the wide width in
their output. Schema 1 has no wide-alignment node property, so the browser
check exercises constrained content width only.

**Consequences.** The token roles and fixed defaults give existing designs
a predictable appearance without a schema migration. Editor controls for
new roles such as radius or spacing would need an additive design contract
change. The adapters keep their own mappings because they emit different
formats. The browser fidelity check compares those mappings against each
other on the shipped designs and checks real computed styles; unit tests pin
the token mapping in each adapter.
