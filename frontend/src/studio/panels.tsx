import { AssetsPanel, FontFileField, ImageField, ShareImageField } from "./assets";
import { MenuEditor } from "./MenuEditor";
import { useState } from "react";
import {
  applyPartPreset,
  footerPresets,
  headerPresets,
  applyMenuPreset,
  menuPresetOf,
  menuPresets,
  presetOf,
  type DNode,
  findFirst,
  insertNear,
  setDescription,
  setSidebar,
  setStyleToken,
  spec,
  tokenSlug,
  tokenUses,
  updateTokens,
  type Doc,
  type TokenList,
  updateSite,
} from "./doc";
import { StyleFields } from "./StyleEditor";
import { useText } from "../i18n/InterfaceLanguage";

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
  | "el-menu"
  | "el-content"
  | "el-posts"
  | "tagline"
  | "sidebar"
  | "header-presets"
  | "footer-presets"
  | "menu-presets"
  | "menu"
  | "assets"
  | "structure"
  | "site";

type PanelProps = { doc: Doc; onChange: (d: Doc, select?: string) => void };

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
  "el-menu": "Element defaults",
  "el-content": "Element defaults",
  "el-posts": "Element defaults",
  tagline: "Tagline",
  sidebar: "Sidebar",
  "header-presets": "Header presets",
  "footer-presets": "Footer presets",
  "menu-presets": "Menu presets",
  menu: "Menu items",
  assets: "Images and videos",
  structure: "Templates and parts",
  site: "Website settings",
};

export function SitePanel(
  props: PanelProps & {
    panel: Exclude<Panel, "" | "structure">;
    onClose: () => void;
    onInsertImage: (ref: string, alt: string, kind: "image" | "video") => void;
  },
) {
  const { text, caption } = useText();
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
          "el-menu": MenuDefaults,
          "el-content": ContentDefaults,
          "el-posts": PostDefaults,
          tagline: Tagline,
          sidebar: SidebarPanel,
          "header-presets": HeaderPresets,
          "footer-presets": FooterPresets,
          "menu-presets": MenuPresets,
          menu: MenuEditor,
          site: SiteSettingsPanel,
        }[props.panel];
  return (
    <div className="inspector-body">
      <button className="link" onClick={props.onClose}>
        {text("panel.back")}
      </button>
      <h3>{caption(panelTitles[props.panel])}</h3>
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
        Use a system font list, or add a licensed WOFF2 file. Local fonts export with the site; the system list stays as a
        fallback.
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
          <FontFileField
            label={`${f.name} local font`}
            value={f.source ?? ""}
            onChange={(v) =>
              onChange(
                updateTokens(doc, (t) => {
                  if (v) t.fonts![i].source = v;
                  else delete t.fonts![i].source;
                }),
              )
            }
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
        whole
        sections={["Background", "Gradient and texture"]}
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
  // S6b (R18): the atlas's Elements styles for text and tables.
  content: [
    { key: "paragraph", label: "Paragraphs" },
    { key: "quote", label: "Quotes" },
    { key: "separator", label: "Lines" },
    { key: "list", label: "Lists" },
    { key: "table", label: "Tables" },
    { key: "table-header", label: "Table header cells" },
  ],
  // S7 (R19): the atlas's post title, metadata, widget, breadcrumb and
  // pagination styles (screens 15, 17, 24, 30, 32).
  posts: [
    { key: "post-title", label: "Post titles" },
    { key: "post-title:hover", label: "Post titles, on hover" },
    { key: "post-meta", label: "Post date, author and categories" },
    { key: "widget", label: "Widgets" },
    { key: "widget-title", label: "Widget titles" },
    { key: "breadcrumbs", label: "Breadcrumbs" },
    { key: "pagination", label: "Pagination" },
  ],
};

function ElementDefaults({
  doc,
  onChange,
  group,
  initial,
}: PanelProps & { group: keyof typeof elementChoices; initial?: string }) {
  const choices = elementChoices[group];
  const [el, setEl] = useState(initial ?? choices[0].key);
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
const MenuDefaults = (p: PanelProps) => <ElementDefaults {...p} group="link" initial="menu" />;
const ContentDefaults = (p: PanelProps) => <ElementDefaults {...p} group="content" />;
const PostDefaults = (p: PanelProps) => <ElementDefaults {...p} group="posts" />;

// Tagline: the site's description, shown by the tagline element. The
// element needs a description, so the text comes first.
// SiteSettingsPanel: website settings (S5, R15; atlas General › Website
// Preferences, Favicons, Theme Thumbnail, CSS and JavaScript).
const languages = ["en", "en-GB", "fr", "fr-CA", "de", "es", "pt-BR", "it", "nl", "ar", "he", "fa", "ur", "zh", "ja"];
function SiteSettingsPanel({ doc, onChange }: PanelProps) {
  const site = doc.site ?? {};
  const set = (patch: Parameters<typeof updateSite>[1]) => onChange(updateSite(doc, patch));
  return (
    <>
      <div className="field compact">
        <label htmlFor="site-language">Language</label>
        <input
          id="site-language"
          list="site-languages"
          placeholder="en"
          value={site.language ?? ""}
          onChange={(e) => set({ language: e.target.value.trim() })}
        />
        <datalist id="site-languages">
          {languages.map((l) => (
            <option key={l} value={l} />
          ))}
        </datalist>
      </div>
      <div className="field compact">
        <label htmlFor="site-direction">Text direction</label>
        <select
          id="site-direction"
          value={site.direction ?? ""}
          onChange={(e) => set({ direction: e.target.value as "" | "ltr" | "rtl" })}
        >
          <option value="">Left to right</option>
          <option value="rtl">Right to left (Arabic, Hebrew, Persian, Urdu)</option>
        </select>
      </div>
      <div className="field compact">
        <label htmlFor="site-icon">Site icon (favicon)</label>
        <ImageField id="site-icon" value={site.icon ?? ""} onChange={(v) => set({ icon: v })} />
        <small className="muted">A square PNG, SVG or ICO from the project's pictures.</small>
      </div>
      <div className="field compact">
        <label htmlFor="site-thumbnail">Theme thumbnail</label>
        <ImageField id="site-thumbnail" value={site.thumbnail ?? ""} onChange={(v) => set({ thumbnail: v })} />
        <small className="muted">What a CMS shows in its theme list (PNG or JPEG, 1200 × 900).</small>
      </div>
      <details>
        <summary>Search and sharing</summary>
        <div className="field compact">
          <label htmlFor="site-seo-address">Public website address</label>
          <input
            id="site-seo-address"
            type="url"
            placeholder="https://example.com"
            value={site.seo?.baseUrl ?? ""}
            onChange={(e) => set({ seo: { ...site.seo, baseUrl: e.target.value.trim() } })}
          />
          <small className="muted">Used for static links and the sitemap. WordPress uses its own site address.</small>
        </div>
        <div className="field compact">
          <label htmlFor="site-seo-image">Default sharing image</label>
          <ShareImageField
            id="site-seo-image"
            value={site.seo?.shareImage ?? ""}
            onChange={(shareImage) => set({ seo: { ...site.seo, shareImage } })}
          />
        </div>
      </details>
      <div className="field compact">
        <label htmlFor="site-css">Custom CSS</label>
        <textarea
          id="site-css"
          className="code"
          rows={6}
          spellCheck={false}
          value={site.customCss ?? ""}
          onChange={(e) => set({ customCss: e.target.value })}
        />
        <small className="muted">Added after the design's styles, on every page and on the canvas.</small>
      </div>
      <div className="field compact">
        <label htmlFor="site-js">JavaScript</label>
        <textarea
          id="site-js"
          className="code"
          rows={6}
          spellCheck={false}
          value={site.customJs ?? ""}
          onChange={(e) => set({ customJs: e.target.value })}
        />
        <small className="muted">Runs on the exported site only: the canvas runs no script.</small>
      </div>
    </>
  );
}

function Tagline({ doc, onChange }: PanelProps) {
  const header = doc.parts?.find((p) => p.area === "header");
  const scope = header ? `part:${header.id}` : "";
  const shown = scope ? findFirst(doc, scope, "site-tagline") : "";
  const text = doc.meta.description;
  const add = () => {
    if (!header) return;
    const anchor = findFirst(doc, scope, "site-title");
    const first = header.nodes?.[0];
    const fallback = first && spec(first.type)?.container ? `${scope}/0` : scope;
    const r = insertNear(doc, anchor, fallback, { type: "site-tagline" });
    if (r) onChange(r.doc, r.path);
  };
  return (
    <>
      <p className="muted small">A short line about the site. Search engines use it too, as the site's description.</p>
      <div className="field compact">
        <label htmlFor="site-description">Tagline text</label>
        <textarea id="site-description" rows={2} value={text} onChange={(e) => onChange(setDescription(doc, e.target.value))} />
      </div>
      {!header ? (
        <p className="muted small">This design has no header to show it in.</p>
      ) : shown ? (
        <button onClick={() => onChange(doc, shown)}>Select it in the header</button>
      ) : (
        <button onClick={add} disabled={!text.trim()} title={text.trim() ? undefined : "Write the tagline first"}>
          Show it in the header
        </button>
      )}
    </>
  );
}

// SidebarPanel: the sidebar of each template that has one.
function SidebarPanel({ doc, onChange }: PanelProps) {
  const withSidebar = (doc.templates ?? []).filter((t) => t.sidebar);
  if (!withSidebar.length)
    return <p className="muted small">No template has a sidebar yet. Use Sidebar › Add sidebar on a page.</p>;
  return (
    <>
      <p className="muted small">
        The sidebar sits beside the page content from 782px wide, and below it on phones. Width is a CSS length: 30%, 18rem.
      </p>
      {withSidebar.map((t) => (
        <div key={t.id} className="token-block">
          <h4 className="section-label">{t.name}</h4>
          <div className="field compact">
            <label htmlFor={`sb-side-${t.id}`}>Side</label>
            <select
              id={`sb-side-${t.id}`}
              value={t.sidebar!.side}
              onChange={(e) => onChange(setSidebar(doc, t.id, { side: e.target.value as "left" | "right" }))}
            >
              <option value="left">Left</option>
              <option value="right">Right</option>
            </select>
          </div>
          <div className="field compact">
            <label htmlFor={`sb-width-${t.id}`}>Width</label>
            <input
              id={`sb-width-${t.id}`}
              value={t.sidebar!.width ?? ""}
              placeholder="30%"
              onChange={(e) => onChange(setSidebar(doc, t.id, { width: e.target.value }))}
            />
          </div>
          <button className="danger" onClick={() => onChange(setSidebar(doc, t.id, null))}>
            Remove sidebar from {t.name}
          </button>
        </div>
      ))}
    </>
  );
}

// Presets (R4, R7): each button draws its layout from the preset itself.
const sketchPieces = {
  brand: { type: "site-title" },
  menu: { type: "menu" },
  tagline: { type: "site-tagline" },
  social: { type: "social-links" },
  copyright: { type: "copyright" },
};
const sketchNames: Record<string, string> = {
  "site-title": "Logo",
  menu: "Menu",
  "site-tagline": "Tagline",
  "social-links": "Social",
  copyright: "©",
};

function Sketch({ nodes, layout, align }: { nodes: DNode[]; layout: string; align?: string }) {
  return (
    <span className={`sk sk-${layout}`} style={align ? { justifyContent: "center", alignItems: "center" } : undefined}>
      {nodes.map((n, i) =>
        n.type === "group" || n.type === "columns" || n.type === "column" ? (
          <Sketch
            key={i}
            nodes={n.children ?? []}
            layout={n.type === "columns" ? "row" : n.type === "column" ? "stack" : (n.props?.layout ?? "stack")}
            align={n.props?.justify === "center" ? "center" : undefined}
          />
        ) : (
          <span key={i} className="sk-leaf">
            {sketchNames[n.type] ?? n.type}
          </span>
        ),
      )}
    </span>
  );
}

function presetPanel(area: "header" | "footer") {
  return function PresetPanel({ doc, onChange }: PanelProps) {
    if (!doc.parts?.some((p) => p.area === area)) return <p className="muted small">This design has no {area} part.</p>;
    const list = area === "header" ? headerPresets : footerPresets;
    const current = presetOf(doc, area);
    return (
      <>
        <p className="muted small">
          A preset lays out the {area} again with the pieces it already has. Your menu, links and colours stay; other elements
          move below it. Undo brings the old layout back.
        </p>
        <div className="preset-list" role="radiogroup" aria-label={`${area === "header" ? "Header" : "Footer"} presets`}>
          {list.map((p) => (
            <button
              key={p.id}
              role="radio"
              aria-checked={current === p.id}
              data-preset={p.id}
              onClick={() => onChange(applyPartPreset(doc, area, p.id))}
            >
              <Sketch
                nodes={p.build(sketchPieces)}
                layout={p.wrapper.layout === "row" ? "row" : "stack"}
                align={p.wrapper.textAlign}
              />
              <span>{p.label}</span>
            </button>
          ))}
        </div>
      </>
    );
  };
}
// MenuPresets sets the menu's look as a whole (tokens.elements.menu); a
// small menu drawn in the preset's colours shows each one.
function MenuPresets({ doc, onChange }: PanelProps) {
  const current = menuPresetOf(doc);
  const colour = (slug?: string) => (slug ? doc.tokens.colors?.find((c) => c.slug === slug)?.value : undefined);
  return (
    <>
      <p className="muted small">
        A preset sets the look of the whole menu: every menu in the design follows it. Item styles fine-tune it; Undo brings the
        old look back.
      </p>
      <div className="preset-list" role="radiogroup" aria-label="Menu presets">
        {menuPresets.map((p) => {
          const v = p.props(doc);
          return (
            <button
              key={p.id}
              role="radio"
              aria-checked={current === p.id}
              data-preset={p.id}
              onClick={() => onChange(applyMenuPreset(doc, p.id))}
            >
              <span
                className="menu-sample"
                style={{
                  background: colour(v.background),
                  color: colour(v.color),
                  textTransform: v.textTransform as React.CSSProperties["textTransform"],
                  letterSpacing: v.letterSpacing,
                  fontWeight: v.fontWeight ? Number(v.fontWeight) : undefined,
                  borderStyle: v.borderStyle,
                  borderWidth: v.borderWidth,
                  borderColor: colour(v.borderColor),
                  borderRadius: v.borderRadius,
                }}
              >
                <span>Home</span>
                <span>About</span>
                <span>Contact</span>
              </span>
              <span>{p.label}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}

const HeaderPresets = presetPanel("header");
const FooterPresets = presetPanel("footer");
