import { AssetsPanel } from "./assets";
import { MenuEditor } from "./MenuEditor";
import { useState } from "react";
import { setStyleToken, tokenSlug, tokenUses, updateTokens, type Doc, type TokenList } from "./doc";
import { StyleFields } from "./StyleEditor";

// Site-wide panels opened from the ribbon (General, Body). They edit the
// design tokens: every element that refers to a token follows it, on the
// canvas and in every export.

export type Panel =
  | ""
  | "colors"
  | "fonts"
  | "sizes"
  | "widths"
  | "spacing"
  | "page-colors"
  | "page-background"
  | "el-button"
  | "el-link"
  | "el-heading"
  | "menu"
  | "assets";

type PanelProps = { doc: Doc; onChange: (d: Doc) => void };

export const panelTitles: Record<Exclude<Panel, "">, string> = {
  colors: "Site colours",
  fonts: "Fonts",
  sizes: "Font sizes",
  widths: "Content width",
  spacing: "Spacing scale",
  "page-colors": "Page colours",
  "page-background": "Page background",
  "el-button": "Element defaults",
  "el-link": "Element defaults",
  "el-heading": "Element defaults",
  menu: "Menu items",
  assets: "Images",
};

export function SitePanel(
  props: PanelProps & { panel: Exclude<Panel, "">; onClose: () => void; onInsertImage: (ref: string, alt: string) => void },
) {
  const Body =
    props.panel === "assets"
      ? null
      : {
          colors: Colours,
          fonts: Fonts,
          sizes: Sizes,
          widths: Widths,
          spacing: Spacing,
          "page-colors": PageColours,
          "page-background": PageBackground,
          "el-button": ButtonDefaults,
          "el-link": LinkDefaults,
          "el-heading": HeadingDefaults,
          menu: MenuEditor,
        }[props.panel];
  return (
    <div className="inspector-body">
      <button className="link" onClick={props.onClose}>
        ← Page settings
      </button>
      <h3>{panelTitles[props.panel]}</h3>
      {Body ? <Body doc={props.doc} onChange={props.onChange} /> : <AssetsPanel onInsert={props.onInsertImage} />}
    </div>
  );
}

// RemoveButton removes a token nothing uses; a token in use says by how
// many, since removing it would break those elements.
function RemoveButton(props: PanelProps & { list: TokenList; slug: string; name: string; last?: boolean }) {
  const uses = tokenUses(props.doc, props.list, props.slug);
  const why = props.last ? "The design needs at least one" : uses ? `Used ${uses} time${uses > 1 ? "s" : ""}` : "";
  return (
    <button
      className="icon-button danger"
      aria-label={`Remove ${props.name}`}
      title={why ? `Cannot remove: ${why.toLowerCase()}` : `Remove ${props.name}`}
      disabled={!!why}
      onClick={() =>
        props.onChange(
          updateTokens(props.doc, (t) => {
            const list = t[props.list] as { slug: string }[] | null;
            t[props.list] = (list ?? []).filter((x) => x.slug !== props.slug) as never;
          }),
        )
      }
    >
      ×
    </button>
  );
}

function Colours({ doc, onChange }: PanelProps) {
  const colors = doc.tokens.colors ?? [];
  return (
    <>
      <p className="muted small">Name a colour by its role (Primary, Accent), not its hue, so it can change later.</p>
      {colors.map((c, i) => (
        <div key={c.slug} className="token-row">
          <input
            type="color"
            aria-label={`${c.name} colour`}
            value={c.value}
            onChange={(e) => onChange(updateTokens(doc, (t) => void (t.colors![i].value = e.target.value)))}
          />
          <input
            aria-label={`${c.name} name`}
            value={c.name}
            onChange={(e) => onChange(updateTokens(doc, (t) => void (t.colors![i].name = e.target.value)))}
          />
          <code>{c.value}</code>
          <RemoveButton doc={doc} onChange={onChange} list="colors" slug={c.slug} name={c.name} last={colors.length === 1} />
        </div>
      ))}
      <button
        onClick={() =>
          onChange(
            updateTokens(doc, (t) => {
              const name = `Colour ${colors.length + 1}`;
              t.colors = [
                ...colors,
                {
                  slug: tokenSlug(
                    name,
                    colors.map((c) => c.slug),
                  ),
                  name,
                  value: "#888888",
                },
              ];
            }),
          )
        }
      >
        + Add colour
      </button>
    </>
  );
}

function Fonts({ doc, onChange }: PanelProps) {
  const fonts = doc.tokens.fonts ?? [];
  const base = doc.tokens.base;
  return (
    <>
      <div className="field compact">
        <label htmlFor="tk-font">Body text</label>
        <select
          id="tk-font"
          value={base.font}
          onChange={(e) => onChange(updateTokens(doc, (t) => void (t.base.font = e.target.value)))}
        >
          {fonts.map((f) => (
            <option key={f.slug} value={f.slug}>
              {f.name}
            </option>
          ))}
        </select>
      </div>
      <div className="field compact">
        <label htmlFor="tk-heading-font">Headings</label>
        <select
          id="tk-heading-font"
          value={base.headingFont ?? ""}
          onChange={(e) =>
            onChange(
              updateTokens(doc, (t) => {
                if (e.target.value) t.base.headingFont = e.target.value;
                else delete t.base.headingFont;
              }),
            )
          }
        >
          <option value="">Same as body text</option>
          {fonts.map((f) => (
            <option key={f.slug} value={f.slug}>
              {f.name}
            </option>
          ))}
        </select>
      </div>
      <div className="field compact">
        <label htmlFor="tk-line-height">Line height</label>
        <input
          id="tk-line-height"
          inputMode="decimal"
          value={base.lineHeight}
          placeholder="1.6"
          onChange={(e) => onChange(updateTokens(doc, (t) => void (t.base.lineHeight = e.target.value)))}
        />
      </div>
      <h4 className="section-label">Font families</h4>
      <p className="muted small">
        A family is a CSS font list, ending in a generic family (serif, sans-serif). Fonts are not embedded: the visitor's device
        must have them. Uploading font files comes with assets (R13).
      </p>
      {fonts.map((f, i) => (
        <div key={f.slug} className="token-block">
          <div className="token-row">
            <input
              aria-label={`${f.name} name`}
              value={f.name}
              onChange={(e) => onChange(updateTokens(doc, (t) => void (t.fonts![i].name = e.target.value)))}
            />
            <RemoveButton doc={doc} onChange={onChange} list="fonts" slug={f.slug} name={f.name} last={fonts.length === 1} />
          </div>
          <input
            aria-label={`${f.name} font list`}
            className="mono"
            value={f.stack}
            style={{ fontFamily: f.stack }}
            onChange={(e) => onChange(updateTokens(doc, (t) => void (t.fonts![i].stack = e.target.value)))}
          />
        </div>
      ))}
      <button
        onClick={() =>
          onChange(
            updateTokens(doc, (t) => {
              const name = `Font ${fonts.length + 1}`;
              t.fonts = [
                ...fonts,
                {
                  slug: tokenSlug(
                    name,
                    fonts.map((f) => f.slug),
                  ),
                  name,
                  stack: "Georgia, serif",
                },
              ];
            }),
          )
        }
      >
        + Add font
      </button>
    </>
  );
}

function Sizes({ doc, onChange }: PanelProps) {
  const sizes = doc.tokens.fontSizes ?? [];
  return (
    <>
      <p className="muted small">The sizes text can use. Values are CSS lengths: 1rem, 18px, clamp(…).</p>
      {sizes.map((s, i) => (
        <div key={s.slug} className="token-row">
          <input
            aria-label={`${s.name} name`}
            value={s.name}
            onChange={(e) => onChange(updateTokens(doc, (t) => void (t.fontSizes![i].name = e.target.value)))}
          />
          <input
            aria-label={`${s.name} size`}
            className="short"
            value={s.value}
            onChange={(e) => onChange(updateTokens(doc, (t) => void (t.fontSizes![i].value = e.target.value)))}
          />
          <RemoveButton doc={doc} onChange={onChange} list="fontSizes" slug={s.slug} name={s.name} />
        </div>
      ))}
      <button
        onClick={() =>
          onChange(
            updateTokens(doc, (t) => {
              const name = `Size ${sizes.length + 1}`;
              t.fontSizes = [
                ...sizes,
                {
                  slug: tokenSlug(
                    name,
                    sizes.map((s) => s.slug),
                  ),
                  name,
                  value: "1rem",
                },
              ];
            }),
          )
        }
      >
        + Add size
      </button>
    </>
  );
}

function Widths({ doc, onChange }: PanelProps) {
  return (
    <>
      <p className="muted small">How wide text and wide sections may grow on large screens. CSS lengths: 720px, 48rem.</p>
      <div className="field compact">
        <label htmlFor="tk-content-width">Content width</label>
        <input
          id="tk-content-width"
          value={doc.tokens.contentWidth}
          onChange={(e) => onChange(updateTokens(doc, (t) => void (t.contentWidth = e.target.value)))}
        />
      </div>
      <div className="field compact">
        <label htmlFor="tk-wide-width">Wide width</label>
        <input
          id="tk-wide-width"
          value={doc.tokens.wideWidth}
          onChange={(e) => onChange(updateTokens(doc, (t) => void (t.wideWidth = e.target.value)))}
        />
      </div>
    </>
  );
}

function PageColours({ doc, onChange }: PanelProps) {
  const colors = doc.tokens.colors ?? [];
  const pick = (id: string, label: string, key: "background" | "text") => (
    <div className="field compact">
      <label htmlFor={id}>{label}</label>
      <div className="token-row">
        <span className="swatch" style={{ background: colors.find((c) => c.slug === doc.tokens.base[key])?.value }} />
        <select
          id={id}
          value={doc.tokens.base[key]}
          onChange={(e) => onChange(updateTokens(doc, (t) => void (t.base[key] = e.target.value)))}
        >
          {colors.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
  return (
    <>
      <p className="muted small">The page behind every section, and the default text colour. Both come from the site colours.</p>
      {pick("tk-page-bg", "Background", "background")}
      {pick("tk-page-text", "Text", "text")}
    </>
  );
}

function Spacing({ doc, onChange }: PanelProps) {
  const spacing = doc.tokens.spacing ?? [];
  return (
    <>
      <p className="muted small">
        Named spaces padding, margins and corners can use (Format › Box styles). Change a value here and every element using it
        follows. CSS lengths: 1rem, 24px.
      </p>
      {spacing.map((s, i) => (
        <div key={s.slug} className="token-row">
          <input
            aria-label={`${s.name} name`}
            value={s.name}
            onChange={(e) => onChange(updateTokens(doc, (t) => void (t.spacing![i].name = e.target.value)))}
          />
          <input
            aria-label={`${s.name} space`}
            className="short"
            value={s.value}
            onChange={(e) => onChange(updateTokens(doc, (t) => void (t.spacing![i].value = e.target.value)))}
          />
          <code className="muted">{s.slug}</code>
          <RemoveButton doc={doc} onChange={onChange} list="spacing" slug={s.slug} name={s.name} />
        </div>
      ))}
      <button
        onClick={() =>
          onChange(
            updateTokens(doc, (t) => {
              const name = spacing.length === 0 ? "Small" : `Space ${spacing.length + 1}`;
              const slug = tokenSlug(
                name,
                spacing.map((s) => s.slug),
              );
              t.spacing = [...spacing, { slug, name, value: spacing.length === 0 ? "0.5rem" : "1rem" }];
            }),
          )
        }
      >
        + Add space
      </button>
    </>
  );
}

function PageBackground({ doc, onChange }: PanelProps) {
  return (
    <>
      <p className="muted small">
        An image behind every page, over the page colour. Use Tablet and Desktop to change it on larger screens.
      </p>
      <StyleFields
        doc={doc}
        values={doc.tokens.body ?? {}}
        label="Page"
        idPrefix="body"
        sections={["Background"]}
        onSet={(k, v) => onChange(setStyleToken(doc, "body", k, v))}
      />
    </>
  );
}

// Element defaults (tokens.elements): the look every button, link or
// heading has unless the element sets its own style.
const elementChoices: Record<string, { key: string; label: string }[]> = {
  button: [
    { key: "button", label: "Buttons" },
    { key: "button:hover", label: "Buttons, on hover" },
    { key: "button-outline", label: "Outline buttons" },
    { key: "button-outline:hover", label: "Outline buttons, on hover" },
  ],
  link: [
    { key: "link", label: "Links" },
    { key: "link:hover", label: "Links, on hover" },
    { key: "menu", label: "Menus" },
  ],
  heading: [
    { key: "heading", label: "All headings" },
    ...[1, 2, 3, 4, 5, 6].map((n) => ({ key: `h${n}`, label: `Heading ${n}` })),
    { key: "site-title", label: "Site title" },
  ],
};

function ElementDefaults({ doc, onChange, group }: PanelProps & { group: keyof typeof elementChoices }) {
  const choices = elementChoices[group];
  const [el, setEl] = useState(choices[0].key);
  return (
    <>
      <p className="muted small">The default look. An element with its own style keeps it.</p>
      <div className="field compact">
        <label htmlFor="el-which">Element</label>
        <select id="el-which" value={el} onChange={(e) => setEl(e.target.value)}>
          {choices.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
              {Object.keys(doc.tokens.elements?.[c.key] ?? {}).length ? " •" : ""}
            </option>
          ))}
        </select>
      </div>
      <StyleFields
        key={el}
        doc={doc}
        values={doc.tokens.elements?.[el] ?? {}}
        label={choices.find((c) => c.key === el)!.label}
        idPrefix="el"
        onSet={(k, v) => onChange(setStyleToken(doc, `element:${el}`, k, v))}
      />
    </>
  );
}

const ButtonDefaults = (p: PanelProps) => <ElementDefaults {...p} group="button" />;
const LinkDefaults = (p: PanelProps) => <ElementDefaults {...p} group="link" />;
const HeadingDefaults = (p: PanelProps) => <ElementDefaults {...p} group="heading" />;
