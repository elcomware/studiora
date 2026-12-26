import { useAddOnExtras } from "./addOnExtras";
import { canAddLanguage, describeLanguage, languageFont } from "./translations";
import { withLanguage } from "./sectionLanguages";
import { MeasurementInput } from "./MeasurementInput";
import { AssetsPanel, FontFileField, ImageField, ShareImageField, useAssetsContext } from "./assets";
import { MenuEditor } from "./MenuEditor";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Icon, type IconName } from "./icons";
import { SettingHelp } from "./SettingHelp";
import { SettingsTabs } from "./SettingsTabs";
import { PaidNote } from "./PaidNote";
import { usePaidTools } from "./paidTools";
import { SiteScrollbarSettings } from "./SiteScrollbarSettings";
import { BackToTopSettings } from "./BackToTopSettings";
import {
  applyPartPreset,
  alternateLanguage,
  languageTag,
  primaryLanguage,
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
  setThemeDetail,
  setSiteTitle,
  setSidebar,
  productFields,
  type ProductField,
  spec,
  updateTokens,
  type Doc,
  type TokenList,
  updateSite,
} from "./doc";
import { setStorefrontLayout, setProductFields } from "./storefrontSettings";
import { setStyleToken, tokenSlug } from "./tokenTools";
import { tokenUses } from "./tokenUses";
import { StyleFields } from "./StyleEditor";
import { PrecisionColour } from "./PrecisionColour";
import { colourToken, opacityOf, opaquePart, withOpacity } from "./customColour";
import { useText } from "../i18n/InterfaceLanguage";
import { ready } from "./ready";
import { panelTitles, type Panel } from "./panelCatalog";

// Site-wide panels opened from the ribbon (General, Body). They edit the
// design tokens: every element that refers to a token follows it, on the
// canvas and in every export.

type PanelProps = { doc: Doc; onChange: (d: Doc, select?: string) => void };

export function SitePanel(
  props: PanelProps & {
    panel: Exclude<Panel, "page-settings" | "structure">;
    menuId?: string;
    partId?: string;
    focusId?: string;
    onSelect?: (path: string) => void;
    onInsertImage: (ref: string, alt: string, kind: "image" | "video") => void;
  },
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
    <div className="tool-fields">
      {Body ? <Body key={props.panel === "site" ? props.focusId : undefined} doc={props.doc} onChange={props.onChange} initialMenuId={props.menuId} partId={props.partId} focusId={props.focusId} onSelect={props.onSelect} /> : <AssetsPanel onInsert={props.onInsertImage} />}
    </div>
  );
}

// RemoveButton removes a token nothing uses; a token in use says by how
// many, since removing it would break those elements.
function RemoveButton(
  props: PanelProps & {
    list: TokenList;
    slug: string;
    name: string;
    last?: boolean;
  },
) {
  const { text, number } = useText();
  const uses = tokenUses(props.doc, props.list, props.slug);
  const used = uses ? text(uses === 1 ? "panel.removeUsedOne" : "panel.removeUsedMore", { count: number.format(uses) }) : "";
  const why = props.last ? text("panel.removeLast") : used;
  return <>
    <small className="token-uses">{used}</small>
    <button
      type="button"
      className="icon-button token-remove"
      aria-label={text("panel.removeNamed", { name: props.name })}
      title={
        why ? text("panel.removeReason", { reason: why.toLocaleLowerCase() }) : text("panel.removeNamed", { name: props.name })
      }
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
      <Icon name="trash" size={16} />
    </button>
  </>;
}

function Colours({ doc, onChange }: PanelProps) {
  const { text } = useText();
  const colors = doc.tokens.colors ?? [];
  return (
    <>
      <SettingHelp label={text("panel.settingHelp")} help={text("panel.colourAdvice")}>
        <strong>{text("panel.paletteLabel")}</strong>
      </SettingHelp>
      <div className="token-list">
      {colors.map((c, i) => (
        <div key={c.slug} className="token-row token-colour">
          <input
            type="color"
            aria-label={text("panel.fieldColour", { name: c.name })}
            value={opaquePart(c.value)}
            onChange={(e) => onChange(updateTokens(doc, (t) => void (t.colors![i].value = withOpacity(e.target.value, opacityOf(c.value)))))}
          />
          <input
            aria-label={text("panel.fieldName", { name: c.name })}
            value={c.name}
            onChange={(e) => onChange(updateTokens(doc, (t) => void (t.colors![i].name = e.target.value)))}
          />
          <PrecisionColour label={c.name} value={c.value}
            withAlpha={c.slug !== doc.tokens.base.background && c.slug !== doc.tokens.base.text} onApply={hex => {
            if (hex !== c.value) onChange(updateTokens(doc, t => { t.colors![i].value = hex; }));
          }} />
          <RemoveButton doc={doc} onChange={onChange} list="colors" slug={c.slug} name={c.name} last={colors.length === 1} />
        </div>
      ))}
      </div>
      <button
        type="button"
        className="token-add"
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
        {text("panel.colourAdd")}
      </button>
    </>
  );
}

function Fonts({ doc, onChange }: PanelProps) {
  const { text } = useText();
  const fonts = doc.tokens.fonts ?? [];
  const base = doc.tokens.base;
  return (
    <>
      <div className="settings-form">
      <div className="field compact">
        <label htmlFor="tk-font">{text("panel.fontBody")}</label>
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
        <label htmlFor="tk-heading-font">{text("panel.fontHeadings")}</label>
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
          <option value="">{text("panel.fontSame")}</option>
          {fonts.map((f) => (
            <option key={f.slug} value={f.slug}>
              {f.name}
            </option>
          ))}
        </select>
      </div>
      <div className="field compact">
        <label htmlFor="tk-line-height">{text("panel.fontLeading")}</label>
        <input
          id="tk-line-height"
          inputMode="decimal"
          value={base.lineHeight}
          placeholder="1.6"
          onChange={(e) => onChange(updateTokens(doc, (t) => void (t.base.lineHeight = e.target.value)))}
        />
      </div>
      </div>
      <h3 className="settings-heading">{text("panel.fontFamilies")}</h3>
      <p className="muted small">{text("panel.fontAdvice")}</p>
      {fonts.map((f, i) => (
        <div key={f.slug} className="token-block token-font">
          <FontSpecimen font={f} />
          <div className="token-row">
            <input
              aria-label={text("panel.fieldName", { name: f.name })}
              value={f.name}
              onChange={(e) => onChange(updateTokens(doc, (t) => void (t.fonts![i].name = e.target.value)))}
            />
            <RemoveButton doc={doc} onChange={onChange} list="fonts" slug={f.slug} name={f.name} last={fonts.length === 1} />
          </div>
          <input
            aria-label={text("panel.fontList", { name: f.name })}
            className="mono"
            value={f.stack}
            style={{ fontFamily: f.stack }}
            onChange={(e) => onChange(updateTokens(doc, (t) => void (t.fonts![i].stack = e.target.value)))}
          />
          <FontFileField
            label={text("panel.fontLocal", { name: f.name })}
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
        type="button"
        className="token-add"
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
        {text("panel.fontAdd")}
      </button>
    </>
  );
}

// The dialog shows a font as the site does, from the project's own file.
function useSpecimen(font?: { slug: string; stack: string; source?: string }) {
  const assets = useAssetsContext();
  const file = font?.source && assets ? assets.url(font.source.replace(/^assets\//, "")) : "";
  const family = `studiora-specimen-${useId().replace(/\W/g, "")}`;
  useEffect(() => {
    if (!file) return;
    const face = new FontFace(family, `url(${JSON.stringify(file)})`);
    document.fonts.add(face);
    // A file that cannot be read leaves the fonts behind it, as on the site.
    face.load().catch(() => {});
    return () => { document.fonts.delete(face); };
  }, [family, file]);
  return file ? `${family}, ${font!.stack}` : font?.stack;
}

function FontSpecimen({ font }: { font: { slug: string; stack: string; source?: string } }) {
  return <span className="token-specimen" aria-hidden="true"><span style={{ fontFamily: useSpecimen(font) }}>Ag</span></span>;
}

function Sizes({ doc, onChange }: PanelProps) {
  const { text } = useText();
  const sizes = doc.tokens.fontSizes ?? [];
  const stack = useSpecimen(doc.tokens.fonts?.find((font) => font.slug === doc.tokens.base.font));
  return (
    <>
      <p className="muted small">{text("panel.sizeAdvice")}</p>
      <div className="token-list">
      {sizes.map((s, i) => (
        <div key={s.slug} className="token-row token-size">
          <span className="token-specimen" aria-hidden="true"><span style={{ fontFamily: stack, fontSize: `min(${s.value}, 34px)` }}>Aa</span></span>
          <input
            aria-label={text("panel.fieldName", { name: s.name })}
            value={s.name}
            onChange={(e) => onChange(updateTokens(doc, (t) => void (t.fontSizes![i].name = e.target.value)))}
          />
          <input
            aria-label={text("panel.fieldSize", { name: s.name })}
            className="short"
            value={s.value}
            onChange={(e) => onChange(updateTokens(doc, (t) => void (t.fontSizes![i].value = e.target.value)))}
          />
          <RemoveButton doc={doc} onChange={onChange} list="fontSizes" slug={s.slug} name={s.name} />
        </div>
      ))}
      </div>
      <button
        type="button"
        className="token-add"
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
        {text("panel.sizeAdd")}
      </button>
    </>
  );
}

function Widths({ doc, onChange }: PanelProps) {
  const { text, caption, locale } = useText();
  const regionGap = caption("Space between header, page and footer");
  const help = useId();
  return (
    <>
      <div className="settings-form">
      <div className="field compact">
        <SettingHelp label={text("panel.settingHelp")} id={help} help={text("panel.widthAdvice")}>
          <label htmlFor="tk-content-width">{text("panel.widthContent")}</label>
        </SettingHelp>
        <input
          id="tk-content-width" aria-describedby={help}
          value={doc.tokens.contentWidth}
          onChange={(e) => onChange(updateTokens(doc, (t) => void (t.contentWidth = e.target.value)))}
        />
      </div>
      <div className="field compact">
        <label htmlFor="tk-wide-width">{text("panel.widthWide")}</label>
        <input
          id="tk-wide-width" aria-describedby={help}
          value={doc.tokens.wideWidth}
          onChange={(e) => onChange(updateTokens(doc, (t) => void (t.wideWidth = e.target.value)))}
        />
      </div>
      <div className="field compact">
        <label htmlFor="tk-region-gap">{regionGap}</label>
        <MeasurementInput id="tk-region-gap" label={regionGap} kind="length" value={doc.tokens.regionGap ?? ""} place="1.5rem"
          onChange={(value) => onChange(updateTokens(doc, (t) => { if (value) t.regionGap = value; else delete t.regionGap; }))} />
        <small className="muted">{locale === "fr" ? "0 colle les sections en couleur à l’en-tête et au pied de page." : "0 lets coloured sections touch the header and footer."}</small>
      </div>
      </div>
    </>
  );
}

function PageColours({ doc, onChange }: PanelProps) {
  const { text } = useText();
  const colors = doc.tokens.colors ?? [];
  const pick = (id: string, label: string, key: "background" | "text") => (
    <div className="field compact">
      <label htmlFor={id}>{label}</label>
      <div className="token-row">
        <span
          className="swatch"
          style={{
            background: colors.find((c) => c.slug === doc.tokens.base[key])?.value,
          }}
        />
        <select
          id={id}
          value={doc.tokens.base[key]}
          onChange={(e) => onChange(updateTokens(doc, (t) => void (t.base[key] = e.target.value)))}
        >
          {colors.filter(c => opacityOf(c.value) === 100).map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <PrecisionColour label={label} usePalette value={colors.find(c => c.slug === doc.tokens.base[key])?.value}
        onApply={hex => {
          const next = colourToken(doc, hex);
          if (next && next.slug !== doc.tokens.base[key])
            onChange(updateTokens(next.doc, t => { t.base[key] = next.slug; }));
        }} />
    </div>
  );
  return (
    <>
      <p className="muted small">{text("panel.pageColours")}</p>
      {pick("tk-page-bg", text("panel.pageBackground"), "background")}
      {pick("tk-page-text", text("panel.pageText"), "text")}
    </>
  );
}

function Spacing({ doc, onChange }: PanelProps) {
  const { text } = useText();
  const spacing = doc.tokens.spacing ?? [];
  return (
    <>
      <SettingHelp label={text("panel.settingHelp")} help={text("panel.spacingAdvice")}>
        <strong>{text("panel.reusableSpaces")}</strong>
      </SettingHelp>
      <div className="token-list">
      {spacing.map((s, i) => (
        <div key={s.slug} className="token-row token-space">
          <span className="token-specimen" aria-hidden="true"><span className="token-gap" style={{ inlineSize: `min(${s.value}, 100%)` }} /></span>
          <input
            aria-label={text("panel.fieldName", { name: s.name })}
            value={s.name}
            onChange={(e) => onChange(updateTokens(doc, (t) => void (t.spacing![i].name = e.target.value)))}
          />
          <input
            aria-label={text("panel.fieldSpace", { name: s.name })}
            className="short"
            value={s.value}
            onChange={(e) => onChange(updateTokens(doc, (t) => void (t.spacing![i].value = e.target.value)))}
          />
          <code className="muted">{s.slug}</code>
          <RemoveButton doc={doc} onChange={onChange} list="spacing" slug={s.slug} name={s.name} />
        </div>
      ))}
      </div>
      <button
        type="button"
        className="token-add"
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
        {text("panel.spacingAdd")}
      </button>
    </>
  );
}

function PageBackground({ doc, onChange }: PanelProps) {
  const { text } = useText();
  return (
    <>
      <p className="muted small">{text("panel.backgroundAdvice")}</p>
      <div className="look-sheet"><StyleFields
        doc={doc}
        values={doc.tokens.body ?? {}}
        label="Page"
        idPrefix="body"
        whole
        sections={["Background", "Gradient and texture"]}
        write={(next, k, v) => setStyleToken(next, "body", k, v)}
        onChange={onChange}
      /></div>
    </>
  );
}

// Element defaults (tokens.elements): the look every button, link or
// heading has unless the element sets its own style.
const elementChoices: Record<string, { key: string; label: string }[]> = {
  button: [
    { key: "button", label: "Filled buttons" },
    { key: "button:hover", label: "Filled buttons, on hover" },
    { key: "button-outline", label: "Outline buttons" },
    { key: "button-outline:hover", label: "Outline buttons, on hover" },
    { key: "button-text", label: "Text link buttons" },
    { key: "button-text:hover", label: "Text link buttons, on hover" },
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

const buttonText = new Set(["fontFamily", "fontSize", "maxFontSize", "fontWeight", "lineHeight", "letterSpacing", "textTransform"]);

function ElementDefaults({
  doc,
  onChange,
  group,
  initial,
}: PanelProps & { group: keyof typeof elementChoices; initial?: string }) {
  const { text, caption } = useText();
  const choices = elementChoices[group];
  const [el, setEl] = useState(initial ?? choices[0].key);
  const id = useId();
  return (
    <div className="element-defaults">
      <SettingsTabs id={id} label={text("panel.element")} active={el} onChoose={setEl}
        tabs={choices.map(({ key, label }) => ({ id: key, label: caption(label), changed: Object.keys(doc.tokens.elements?.[key] ?? {}).length > 0 }))} />
      <section className="settings-pane look-sheet" role="tabpanel" id={`${id}-${el}-panel`} aria-labelledby={`${id}-${el}`}>
        <p className="muted small">{text("panel.elementAdvice")}</p>
        {(el === "button-outline" || el === "button-text") && <button type="button" onClick={() => {
          let next = doc;
          for (const [key, value] of Object.entries(doc.tokens.elements?.button ?? {}))
            if (value && buttonText.has(key.split("@")[0])) next = setStyleToken(next, `element:${el}`, key, value);
          if (next !== doc) onChange(next);
        }}>{caption("Copy the text settings of filled buttons")}</button>}
        <StyleFields
          key={el}
          doc={doc}
          values={doc.tokens.elements?.[el] ?? {}}
          label={choices.find((c) => c.key === el)!.label}
          idPrefix="el"
          write={(next, k, v) => setStyleToken(next, `element:${el}`, k, v)}
          onChange={onChange}
        />
      </section>
    </div>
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
const contentLanguageCopy = {
  en: {
    place: "Where its words are", page: "On the same page", separate: "On separate pages",
    pageHelp: "Each page holds its words in every language. Change the language above the page to write and see them.",
    separateHelp: "Every page gets a copy for this language, which you build yourself.",
    limit: "Pages can hold two languages in this version. More languages can have pages of their own.",
    preparing: "Being prepared: exports leave it out until you turn on “Visitors see it” above the page.",
    kept: "Words already written stay in the project and come back when you add the language again.",
    font: "Font", sameFont: "Same fonts as the site", fontHelp: "Every text in this language uses it. Choose one that has its letters; add fonts under General, Fonts.",
    headings: "Heading line spacing", sameSpacing: "As on the page",
  },
  fr: {
    place: "Où sont ses textes", page: "Sur la même page", separate: "Sur des pages séparées",
    pageHelp: "Chaque page contient ses textes dans toutes les langues. Changez de langue au-dessus de la page pour les écrire et les voir.",
    separateHelp: "Chaque page reçoit une copie pour cette langue, que vous composez vous-même.",
    limit: "Les pages peuvent contenir deux langues dans cette version. D’autres langues peuvent avoir leurs propres pages.",
    preparing: "En préparation : les exports l’ignorent tant que « Visible par les visiteurs » n’est pas activé au-dessus de la page.",
    kept: "Les textes déjà écrits restent dans le projet et reviennent si vous ajoutez à nouveau la langue.",
    font: "Police", sameFont: "Mêmes polices que le site", fontHelp: "Tous les textes de cette langue l’utilisent. Choisissez-en une qui contient ses lettres ; ajoutez des polices dans Général, Polices.",
    headings: "Interligne des titres", sameSpacing: "Comme sur la page",
  },
};

function ContentLanguages({ doc, onChange }: PanelProps) {
  const { text, locale: shown } = useText();
  const say = contentLanguageCopy[shown === "fr" ? "fr" : "en"];
  const [tag, setTag] = useState("");
  const [label, setLabel] = useState<string>();
  const [direction, setDirection] = useState<"ltr" | "rtl">();
  const [place, setPlace] = useState<"page" | "separate">();
  const locales = doc.site?.locales ?? [];
  const candidate = tag.trim();
  const known = describeLanguage(candidate);
  const name = (label ?? known.label).trim(), reads = direction ?? known.direction;
  const { permissions } = useAddOnExtras();
  const room = canAddLanguage(doc, permissions), where = room ? place ?? "page" : "separate";
  const duplicate = [primaryLanguage(doc), ...locales.map((l) => l.tag)].some((known) => known.toLowerCase() === candidate.toLowerCase());
  const reserved = (doc.pages ?? []).some((p) => !p.home && !alternateLanguage(doc, p) && p.slug === candidate.toLowerCase());
  const canAdd = languageTag.test(candidate) && name.length > 0 && !duplicate && !reserved;
  const change = (next: NonNullable<Doc["site"]>["locales"]) => onChange(updateSite(doc, { locales: next }));
  return (
    <section className="website-settings-group">
      <h3>{text("panel.contentLanguages")}</h3>
      <p className="muted">{text("panel.contentLanguagesHelp")}</p>
      {locales.map((locale) => {
        const used = (doc.pages ?? []).some((p) => alternateLanguage(doc, p) === locale.tag);
        const set = (patch: Partial<typeof locale>) => change(locales.map((item) => item.tag === locale.tag ? { ...item, ...patch } : item));
        return (
          <div key={locale.tag} className="field compact">
            <label htmlFor={`locale-${locale.tag}`}>{locale.label} ({locale.tag})</label>
            <select id={`locale-${locale.tag}`} value={locale.direction ?? "ltr"}
              onChange={(e) => set({ direction: e.target.value as "ltr" | "rtl" })}>
              <option value="ltr">{text("panel.leftToRight")}</option>
              <option value="rtl">{text("panel.rightToLeft")}</option>
            </select>
            {(locale.onPage || room) && <select aria-label={`${say.place}: ${locale.label}`} value={locale.onPage ? "page" : "separate"}
              onChange={(e) => change(locales.map(({ onPage: _, hidden: __, ...item }) => item.tag !== locale.tag
                ? { ...item, ...(_ && { onPage: _ }), ...(__ && { hidden: __ }) }
                : e.target.value === "page" ? { ...item, onPage: true, hidden: true } : item))}>
              <option value="page">{say.page}</option>
              <option value="separate">{say.separate}</option>
            </select>}
            {locale.onPage && locale.hidden && <small className="muted">{say.preparing}</small>}
            <label htmlFor={`locale-font-${locale.tag}`}>{say.font}</label>
            <select id={`locale-font-${locale.tag}`} value={locale.font ?? ""} title={say.fontHelp}
              onChange={(e) => change(locales.map((item) => item.tag === locale.tag ? languageFont(item, e.target.value) : item))}>
              <option value="">{say.sameFont}</option>
              {doc.tokens.fonts?.map((font) => <option key={font.slug} value={font.slug}>{font.name}</option>)}
            </select>
            {locale.font && <>
              <label htmlFor={`locale-headings-${locale.tag}`}>{say.headings}</label>
              <select id={`locale-headings-${locale.tag}`} value={locale.headingLineHeight ?? ""}
                onChange={(e) => change(locales.map((item) => item.tag === locale.tag ? languageFont(item, item.font, e.target.value) : item))}>
                <option value="">{say.sameSpacing}</option>
                {[...new Set(["1.1", "1.25", "1.4", "1.6", locale.headingLineHeight ?? "1.25"])].sort().map((value) =>
                  <option key={value} value={value}>{new Intl.NumberFormat(shown).format(Number(value))}</option>)}
              </select>
            </>}
            <button type="button" disabled={used} onClick={() => change(locales.filter((item) => item.tag !== locale.tag))}>
              {text("panel.removeContentLanguage", { language: locale.label })}
            </button>
            {used ? <small className="muted">{text("panel.contentLanguageInUse")}</small> : locale.onPage && <small className="muted">{say.kept}</small>}
          </div>
        );
      })}
      <div className="field compact">
        <label htmlFor="content-language-tag">{text("panel.languageTag")}</label>
        <input id="content-language-tag" list="site-languages" placeholder="fr-CA" maxLength={42} value={tag} onChange={(e) => setTag(e.target.value)} />
        {(duplicate || reserved) && <small className="muted">{text("panel.languageTagUnavailable")}</small>}
        <label htmlFor="content-language-label">{text("panel.languageLabel")}</label>
        <input id="content-language-label" maxLength={100} value={label ?? known.label} onChange={(e) => setLabel(e.target.value)} />
        <label htmlFor="content-language-direction">{text("panel.direction")}</label>
        <select id="content-language-direction" value={reads} onChange={(e) => setDirection(e.target.value as "ltr" | "rtl")}>
          <option value="ltr">{text("panel.leftToRight")}</option>
          <option value="rtl">{text("panel.rightToLeft")}</option>
        </select>
        <label htmlFor="content-language-place">{say.place}</label>
        <select id="content-language-place" value={where} disabled={!room} aria-describedby="content-language-place-help"
          onChange={(e) => setPlace(e.target.value as "page" | "separate")}>
          <option value="page">{say.page}</option>
          <option value="separate">{say.separate}</option>
        </select>
        <small className="muted" id="content-language-place-help">{!room ? say.limit : where === "page" ? say.pageHelp : say.separateHelp}</small>
        <button type="button" disabled={!canAdd} onClick={() => {
          if (!canAdd) return;
          onChange(updateSite(where === "page" ? withLanguage(doc, candidate) : doc,
            { locales: [...locales, { tag: candidate, label: name, direction: reads, ...(where === "page" && { onPage: true, hidden: true }) }] }));
          setTag("");
          setLabel(undefined);
          setDirection(undefined);
          setPlace(undefined);
        }}>{text("panel.addContentLanguage")}</button>
      </div>
    </section>
  );
}

type WebsiteTab = "general" | "language" | "branding" | "search" | "storefront" | "code";

// The name and the line under it that visitors see. A site always has a name,
// so an emptied field keeps the last one until new words are typed.
export function SiteIdentity({ doc, onChange }: Pick<PanelProps, "doc" | "onChange">) {
  const { text } = useText();
  const [title, setTitle] = useState<string>();
  return <>
    <div className="field compact">
      <label htmlFor="site-title">{text("websiteSettings.title")}</label>
      <input id="site-title" maxLength={200} value={title ?? doc.meta.name} aria-describedby="site-title-help"
        aria-invalid={title !== undefined && !title.trim()}
        onChange={(event) => {
          setTitle(event.target.value);
          const next = event.target.value.trim();
          if (next && next !== doc.meta.name) onChange(setSiteTitle(doc, next));
        }}
        onBlur={() => setTitle(undefined)} />
      <small className="muted" id="site-title-help">{text("websiteSettings.titleHelp")}</small>
    </div>
    <div className="field compact">
      <label htmlFor="site-tagline">{text("panel.taglineText")}</label>
      <textarea id="site-tagline" rows={2} value={doc.meta.description}
        onChange={(event) => onChange(setDescription(doc, event.target.value))} />
    </div>
  </>;
}

// What a CMS lists beside the theme's name. A theme always has a version, so
// an unfinished one is not kept.
function ThemeDetails({ doc, onChange }: Pick<PanelProps, "doc" | "onChange">) {
  const { text } = useText();
  const [version, setVersion] = useState<string>();
  const valid = version === undefined || /^\d+(\.\d+){1,3}$/.test(version.trim());
  return <>
    <div className="field compact">
      <label htmlFor="theme-author">{text("panel.themeAuthor")}</label>
      <input id="theme-author" maxLength={120} placeholder="Studiora" value={doc.meta.author} aria-describedby="theme-author-help"
        onChange={(event) => onChange(setThemeDetail(doc, "author", event.target.value))} />
      <small className="muted" id="theme-author-help">{text("panel.themeAuthorAdvice")}</small>
    </div>
    <div className="field compact">
      <label htmlFor="theme-version">{text("panel.themeVersion")}</label>
      <input id="theme-version" maxLength={20} value={version ?? doc.meta.version} aria-invalid={!valid} aria-describedby="theme-version-help"
        onChange={(event) => {
          setVersion(event.target.value);
          const next = event.target.value.trim();
          if (/^\d+(\.\d+){1,3}$/.test(next) && next !== doc.meta.version) onChange(setThemeDetail(doc, "version", next));
        }}
        onBlur={() => setVersion(undefined)} />
      <small className="muted" id="theme-version-help">{text("panel.themeVersionAdvice")}</small>
    </div>
  </>;
}

function websiteTabForField(field?: string): WebsiteTab {
  if (!field || field === "site-title" || field === "site-description") return "general";
  if (field === "site-icon" || field === "site-thumbnail") return "branding";
  if (field?.startsWith("site-seo-")) return "search";
  if (field?.startsWith("site-store-") && ready.storefront) return "storefront";
  if (field === "site-css" || field === "site-js") return "code";
  return "language";
}

function SiteSettingsPanel({ doc, onChange, focusId }: PanelProps & { focusId?: string }) {
  const { caption, text } = useText();
  const site = doc.site ?? {};
  const toolState = usePaidTools().state, codeClosed = toolState !== "open";
  const set = (patch: Parameters<typeof updateSite>[1]) => onChange(updateSite(doc, patch));
  const tabId = useId();
  const tabList = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState(() => websiteTabForField(focusId));
  // Reset the previous pane’s scroll when switching tabs, not when a
  // shortcut first opens the modal at an explicitly focused control.
  const previousTab = useRef(activeTab);
  useLayoutEffect(() => {
    if (previousTab.current !== activeTab) {
      tabList.current?.closest(".studio-tool-body")?.scrollTo({ top: 0 });
      previousTab.current = activeTab;
    }
  }, [activeTab]);
  const tabs: { id: WebsiteTab; label: string; icon: IconName }[] = [
    { id: "general", label: text("websiteSettings.general"), icon: "title" },
    { id: "language", label: text("panel.language"), icon: "defaults" },
    { id: "branding", label: text("websiteSettings.branding"), icon: "logo" },
    { id: "search", label: text("panel.seo"), icon: "search" },
    ...(ready.storefront ? [{ id: "storefront", label: text("websiteSettings.storefront"), icon: "template" } as const] : []),
    ...(toolState !== "hidden" || site.customCss || site.customJs ? [{ id: "code", label: text("websiteSettings.code"), icon: "code" } as const] : []),
  ];
  const pane = (id: WebsiteTab, children: ReactNode) => (
    <section className="website-settings-pane page-settings-pane" role="tabpanel" id={`${tabId}-${id}-panel`}
      aria-labelledby={`${tabId}-${id}`} hidden={activeTab !== id}>
      <div className="page-settings-form">{children}</div>
    </section>
  );
  return (
    <div className="website-settings-fields">
      <SettingsTabs id={tabId} label={caption(panelTitles.site)} tabs={tabs} active={activeTab} onChoose={setActiveTab} listRef={tabList} />
      {pane("general", <SiteIdentity doc={doc} onChange={onChange} />)}
      {pane("language", <>
        <div className="field compact">
          <label htmlFor="site-language">{text("panel.language")}</label>
          <input
            id="site-language"
            disabled={!!site.locales?.length}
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
          <label htmlFor="site-direction">{text("panel.direction")}</label>
          <select
            id="site-direction"
            value={site.direction ?? ""}
            onChange={(e) => set({ direction: e.target.value as "" | "ltr" | "rtl" })}
          >
            <option value="">{text("panel.leftToRight")}</option>
            <option value="rtl">{text("panel.rightToLeft")}</option>
          </select>
        </div>
        <ContentLanguages doc={doc} onChange={onChange} />
      </>)}
      {pane("branding", <>
        <div className="field compact">
          <label htmlFor="site-icon">{text("panel.favicon")}</label>
          <ImageField id="site-icon" value={site.icon ?? ""} onChange={(v) => set({ icon: v })} />
          <small className="muted">{text("panel.faviconAdvice")}</small>
        </div>
        <div className="field compact">
          <label htmlFor="site-thumbnail">{text("panel.themeThumbnail")}</label>
          <ImageField id="site-thumbnail" value={site.thumbnail ?? ""} onChange={(v) => set({ thumbnail: v })} />
          <small className="muted">{text("panel.themeThumbnailAdvice")}</small>
        </div>
        <ThemeDetails doc={doc} onChange={onChange} />
        <SiteScrollbarSettings doc={doc} onChange={onChange} />
        <BackToTopSettings doc={doc} onChange={onChange} />
      </>)}
      {pane("search", <>
        <div className="field compact">
          <label htmlFor="site-seo-address">{text("panel.seoAddress")}</label>
          <input
            id="site-seo-address"
            type="url"
            placeholder="https://example.com"
            value={site.seo?.baseUrl ?? ""}
            onChange={(e) => set({ seo: { ...site.seo, baseUrl: e.target.value.trim() } })}
          />
          <small className="muted">{text("panel.seoAddressHelp")}</small>
        </div>
        <div className="field compact">
          <label htmlFor="site-seo-image">{text("panel.seoImage")}</label>
          <ShareImageField
            id="site-seo-image"
            value={site.seo?.shareImage ?? ""}
            onChange={(shareImage) => set({ seo: { ...site.seo, shareImage } })}
          />
        </div>
      </>)}
      {ready.storefront && pane("storefront", <StorefrontLayoutFields doc={doc} onChange={onChange} />)}
      {pane("code", <>
        <div className="field compact">
          <label htmlFor="site-css">{text("panel.css")}</label>
          <textarea
            id="site-css"
            className="code"
            rows={6}
            spellCheck={false}
            readOnly={codeClosed}
            value={site.customCss ?? ""}
            onChange={(e) => set({ customCss: e.target.value })}
          />
          <small className="muted">{text("panel.cssAdvice")}</small>
          <PaidNote tool="site-css" />
          {codeClosed && site.customCss && <button type="button" className="small" onClick={() => set({ customCss: "" })}>{text("sections.galleryRemove")}</button>}
        </div>
        <div className="field compact">
          <label htmlFor="site-js">JavaScript</label>
          <textarea
            id="site-js"
            className="code"
            rows={6}
            spellCheck={false}
            readOnly={codeClosed}
            value={site.customJs ?? ""}
            onChange={(e) => set({ customJs: e.target.value })}
          />
          <small className="muted">{text("panel.jsAdvice")}</small>
          <PaidNote tool="site-js" />
          {codeClosed && site.customJs && <button type="button" className="small" onClick={() => set({ customJs: "" })}>{text("sections.galleryRemove")}</button>}
        </div>
      </>)}
    </div>
  );
}

const storeRoles = ["catalog", "product", "cart", "checkout"] as const;

function StorefrontLayoutFields({ doc, onChange }: PanelProps) {
  const { text } = useText();
  const layouts = (doc.templates ?? []).filter((tpl) => findFirst(doc, `template:${tpl.id}`, "content"));
  return (
    <section className="website-settings-group">
      <SettingHelp label={text("panel.storefrontHelpButton")} help={text("panel.storefrontHelp")}>
        <h3>{text("panel.storefront")}</h3>
      </SettingHelp>
      <div className="storefront-layout-fields">
      {storeRoles.map((role) => (
        <div className="field compact" key={role}>
          <label htmlFor={`site-store-${role}`}>{text(`panel.storefront.${role}`)}</label>
          <select
            id={`site-store-${role}`}
            value={doc.site?.storefront?.[role] ?? ""}
            onChange={(e) => onChange(setStorefrontLayout(doc, role, e.currentTarget.value))}
          >
            <option value="">{text("panel.storefrontDefault")}</option>
            {layouts.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name}
              </option>
            ))}
          </select>
        </div>
      ))}
      </div>
      <ProductFields doc={doc} onChange={onChange} />
    </section>
  );
}

function ProductFields({ doc, onChange }: PanelProps) {
  const { text } = useText();
  const fields = doc.site?.storefront?.productFields ?? [];
  const available = productFields.filter((field) => !fields.includes(field));
  const [selected, setSelected] = useState<ProductField | "">("");
  const update = (next: ProductField[]) => onChange(setProductFields(doc, next));
  const move = (index: number, delta: number) => {
    const next = [...fields];
    const other = index + delta;
    if (other < 0 || other >= next.length) return;
    [next[index], next[other]] = [next[other], next[index]];
    update(next);
  };
  return (
    <fieldset aria-label={text("panel.productFields")} className="field compact storefront-product-fields">
      <SettingHelp label={text("panel.productFieldsHelpButton")} help={text("panel.productFieldsHelp")}>
        <h4>{text("panel.productFields")}</h4>
      </SettingHelp>
      {fields.length > 0 ? (
        <ol aria-label={text("panel.productFields")}>
          {fields.map((field, index) => {
            const label = text(`panel.productField.${field}`);
            return (
              <li key={field}>
                <span>{label}</span>{" "}
                <button type="button" disabled={index === 0} aria-label={text("panel.productFieldUp", { field: label })} onClick={() => move(index, -1)}>↑</button>{" "}
                <button type="button" disabled={index + 1 === fields.length} aria-label={text("panel.productFieldDown", { field: label })} onClick={() => move(index, 1)}>↓</button>{" "}
                <button type="button" aria-label={text("panel.productFieldRemove", { field: label })} onClick={() => update(fields.filter((entry) => entry !== field))}>×</button>
              </li>
            );
          })}
        </ol>
      ) : <small className="muted">{text("panel.productFieldsDefault")}</small>}
      {available.length > 0 && (
        <>
          <label htmlFor="store-product-field">{text("panel.productFieldChoose")}</label>
          <select id="store-product-field" value={available.includes(selected as ProductField) ? selected : ""}
            onChange={(event) => setSelected(event.currentTarget.value as ProductField | "")}>
            <option value="">{text("panel.productFieldChoose")}</option>
            {available.map((field) => <option value={field} key={field}>{text(`panel.productField.${field}`)}</option>)}
          </select>
          <button type="button" disabled={!selected || !available.includes(selected)}
            onClick={() => { if (selected && available.includes(selected)) update([...fields, selected]); setSelected(""); }}>
            {text("panel.productFieldAdd")}
          </button>
        </>
      )}
    </fieldset>
  );
}

function Tagline({ doc, onChange }: PanelProps) {
  const { text } = useText();
  const header = doc.parts?.find((p) => p.area === "header");
  const scope = header ? `part:${header.id}` : "";
  const shown = scope ? findFirst(doc, scope, "site-tagline") : "";
  const description = doc.meta.description;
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
      <p className="muted small">{text("panel.taglineAdvice")}</p>
      <div className="field compact">
        <label htmlFor="site-description">{text("panel.taglineText")}</label>
        <textarea
          id="site-description"
          rows={2}
          value={description}
          onChange={(e) => onChange(setDescription(doc, e.target.value))}
        />
      </div>
      {!header ? (
        <p className="muted small">{text("panel.taglineNoHeader")}</p>
      ) : shown ? (
        <button onClick={() => onChange(doc, shown)}>{text("panel.taglineSelect")}</button>
      ) : (
        <button onClick={add} disabled={!description.trim()} title={description.trim() ? undefined : text("panel.taglineFirst")}>
          {text("panel.taglineShow")}
        </button>
      )}
    </>
  );
}

// SidebarPanel: the sidebar of each template that has one.
function SidebarPanel({ doc, onChange }: PanelProps) {
  const { text } = useText();
  const withSidebar = (doc.templates ?? []).filter((t) => t.sidebar);
  if (!withSidebar.length) return <p className="muted small">{text("panel.sidebarEmpty")}</p>;
  return (
    <>
      <p className="muted small">{text("panel.sidebarHelp")}</p>
      {withSidebar.map((t) => (
        <div key={t.id} className="token-block">
          <h4 className="section-label">{t.name}</h4>
          <div className="field compact">
            <label htmlFor={`sb-side-${t.id}`}>{text("panel.side")}</label>
            <select
              id={`sb-side-${t.id}`}
              value={t.sidebar!.side}
              onChange={(e) =>
                onChange(
                  setSidebar(doc, t.id, {
                    side: e.target.value as "left" | "right",
                  }),
                )
              }
            >
              <option value="left">{text("panel.sideLeft")}</option>
              <option value="right">{text("panel.sideRight")}</option>
            </select>
          </div>
          <div className="field compact">
            <label htmlFor={`sb-width-${t.id}`}>{text("panel.sideWidth")}</label>
            <input
              id={`sb-width-${t.id}`}
              value={t.sidebar!.width ?? ""}
              placeholder="30%"
              onChange={(e) => onChange(setSidebar(doc, t.id, { width: e.target.value }))}
            />
          </div>
          <button className="danger" onClick={() => onChange(setSidebar(doc, t.id, null))}>
            {text("panel.removeSidebar", { name: t.name })}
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
  const { caption } = useText();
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
            {caption(sketchNames[n.type] ?? n.type)}
          </span>
        ),
      )}
    </span>
  );
}

function presetPanel(area: "header" | "footer") {
  return function PresetPanel({ doc, onChange, partId }: PanelProps & { partId?: string }) {
    const { text, caption } = useText();
    if (!doc.parts?.some((p) => p.area === area && (!partId || p.id === partId)))
      return <p className="muted small">{text(area === "header" ? "panel.noHeaderPart" : "panel.noFooterPart")}</p>;
    const list = area === "header" ? headerPresets : footerPresets;
    const current = presetOf(doc, area, partId);
    return (
      <>
        <p className="muted small">
          {text("panel.partPresetHelp", {
            area: text(area === "header" ? "panel.partHeader" : "panel.partFooter"),
          })}
        </p>
        <div
          className="preset-list"
          role="radiogroup"
          aria-label={text(area === "header" ? "panel.headerPresets" : "panel.footerPresets")}
        >
          {list.map((p) => (
            <button
              key={p.id}
              role="radio"
              aria-checked={current === p.id}
              data-preset={p.id}
              onClick={() => onChange(applyPartPreset(doc, area, p.id, partId))}
            >
              <Sketch
                nodes={p.build(sketchPieces)}
                layout={p.wrapper.layout === "row" ? "row" : "stack"}
                align={p.wrapper.textAlign}
              />
              <span>{caption(p.label)}</span>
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
  const { text, caption } = useText();
  const current = menuPresetOf(doc);
  const colour = (slug?: string) => (slug ? doc.tokens.colors?.find((c) => c.slug === slug)?.value : undefined);
  return (
    <>
      <p className="muted small">{text("panel.menuPresetsHelp")}</p>
      <div className="preset-list" role="radiogroup" aria-label={text("panel.menuPresets")}>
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
                <span>{text("panel.sampleHome")}</span>
                <span>{text("panel.sampleAbout")}</span>
                <span>{text("panel.sampleContact")}</span>
              </span>
              <span>{caption(p.label)}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}

const HeaderPresets = presetPanel("header");
const FooterPresets = presetPanel("footer");

export default SitePanel;
