# 0012: Node styles compile to shared hashed classes

**Context.** Schema batch S1 lets every node carry style properties, with
overrides from tablet (600px) and desktop (1024px) up, and adds a spacing
scale, page body styles and element defaults. WordPress core blocks have
no per-device styles. Their native style attributes cover only part of
the properties. A WordPress-only mapping would also drift from the canvas,
which the HTML target renders.

**Decision.** One CMS-neutral package,
`internal/adapters/targets/stylecss`, turns style properties into CSS for
every target. A target supplies only its token variable names and the
selector a node's style goes on.

- **Class.** A styled node carries the class `st-<FNV-32 of its type and
  style props>`. Equal styles share one rule, and output stays stable
  across compiles. `Target.Compile` stays pure.
- **Rules.** Each rule is mobile first: the base value, then one min-width
  query per breakpoint.
- **hidden.** It is resolved per device range (`max-width: 599.98px`, and so
  on), so hiding on desktop never hides on a phone. In preview a hidden node
  is drawn, dimmed, only while it or something in it is selected (in the
  Structure panel), so the canvas otherwise looks like the website.
- **HTML.** Rules go into `studiora.css`. The built-in look and the element
  defaults sit in the cascade layers `studiora-base` and then
  `studiora-elements`. Node rules are unlayered, so a node's own style
  always wins.
- **WordPress.** Rules go into theme.json `styles.css`, which WordPress
  prints with global styles. Selectors start with `:root`, so they outrank
  core's `:root :where(...)` styles. Blocks carry the class as `className`,
  both in the attributes and in the saved markup. Spacing sizes become
  `settings.spacing.spacingSizes`.

**Consequences.**
- The canvas, static sites and WordPress draw the same style from the same
  code. Another CMS reuses the package.
- In WordPress's editor, block style controls do not show these styles.
  They are design-owned and come back from Studio on the next export.
- WordPress custom CSS cannot reach design assets, so `assets/` background
  images are left out there and reported in Compatibility until the theme
  ships its assets (X6).
- The canvas lays out Desktop at 1280px and scales it to fit, so every
  device shows its own range.
