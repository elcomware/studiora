import { useRef, useState, type CSSProperties, type ComponentProps } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { assetOf, assetRef, useAssetsContext } from "./assets";
import { Glyph } from "./IconField";
import { ToolDraftActions } from "./ToolDialog";
import { dividerFamilies, dividerNode, dividerRecipes, dividerStyles, matchesDividerSearch, retainDividerStyle, type DividerFamily, type DividerRecipe } from "./dividerCatalog";
import type { DNode, Doc, Props } from "./doc";
import "../../../internal/adapters/targets/stylecss/divider.css";
import "./divider-gallery.css";

const fixedColour = /^#[0-9a-f]{6}$/i;
const fixedChoice = "@fixed";

type PropsForGallery = { doc: Doc; existing?: DNode; onApply: (node: DNode) => boolean };
const cssLength = /^(?:0|\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw|ch))$/;

function Specimen({ node, doc, dark, labelled = false }: { node: DNode; doc: Doc; dark: boolean; labelled?: boolean }) {
  const assets = useAssetsContext();
  const props = node.props ?? {};
  const palette = (slug: string | undefined, fallback: string) =>
    (doc.tokens.colors ?? []).find(c => c.slug === slug)?.value || fallback;
  const surface = palette(doc.tokens.base.background, "#fff");
  const ink = palette(doc.tokens.base.text, "#181c22");
  const literal = props.dividerFixedColor || "";
  const tone = fixedColour.test(literal) ? literal : palette(props.color || props.borderColor, dark ? surface : ink);
  const kind = props.dividerKind ?? "";
  const style = kind === "shape" || kind === "decorative" ? kind : props.dividerStyle || "solid";
  const length = props.boxWidth && cssLength.test(props.boxWidth) ? props.boxWidth : undefined;
  const thickness = props.borderWidth && cssLength.test(props.borderWidth) ? props.borderWidth : undefined;
  const ownStyle = {color:tone,width:length,"--divider-before":dark ? ink : surface,"--divider-after":tone,
    ...(thickness ? {"--divider-thickness":thickness} : {}),
    ...(props.dividerGap && cssLength.test(props.dividerGap) ? {"--divider-gap":props.dividerGap} : {}),
  } as CSSProperties;
  const validGlyph = props.dividerIcon as ComponentProps<typeof Glyph>["name"];
  return <span className="divider-swatch" data-divider-preview={labelled ? dark ? "dark" : "light" : undefined}
    aria-hidden="true" style={{background:dark ? ink : surface,color:tone}}>
    {node.type === "spacer" ?
      <span className="divider-swatch-space divider-space-preview" style={{height:(doc.tokens.spacing ?? []).find(value => value.slug === props.dividerSpace)?.value ?? props.dividerSpace ?? props.height}} /> :
      kind === "line" ? <hr className={`separator studiora-divider divider-align-${props.dividerAlign || "center"} divider-kind-line`}
        data-divider-style={style} style={ownStyle} /> :
      <span className={`separator studiora-divider divider-align-${props.dividerAlign || "center"} divider-kind-${kind}`}
        data-divider-style={style} data-divider-shape={props.dividerShape} data-divider-ornament={props.dividerOrnament}
        style={ownStyle}>
        {kind === "text" && <span className="divider-center">{props.dividerText}</span>}
        {kind === "icon" && <span className="divider-center"><Glyph name={validGlyph} size={16} /></span>}
        {kind === "image" && props.dividerImage && <span className="divider-center"><img alt="" src={assets?.url(assetOf(props.dividerImage))} /></span>}
      </span>}
  </span>;
}

export default function DividerGallery({ doc, existing, onApply }: PropsForGallery) {
  const { text, number } = useText();
  const french = number.resolvedOptions().locale.toLowerCase().startsWith("fr");
  const assets = useAssetsContext();
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const [family, setFamily] = useState<DividerFamily | "">("");
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<DividerRecipe>();
  const [edits, setEdits] = useState<Props>({});
  const [failed, setFailed] = useState(false);
  const [showImage, setShowImage] = useState(false);
  const rasterImages = (assets?.list ?? []).filter(a => a.kind === "image" && /\.(?:png|jpe?g|webp|avif|gif)$/i.test(a.name));
  const localName = (r: DividerRecipe) => r.name[french ? 1 : 0];
  const found = dividerRecipes.filter(item => (!family || item.family === family) &&
    matchesDividerSearch(item, text(`dividers.family.${item.family}`), query, french));
  const choose = (item: DividerRecipe) => { setChosen(item); setEdits({}); setFailed(false); setShowImage(false); };
  const picked = chosen ? retainDividerStyle(dividerNode(chosen,french),existing) : undefined;
  const draft = picked && {...picked, props:{...picked.props,...edits}};
  if (draft && !showImage && draft.props.dividerImage) delete draft.props.dividerImage;
  if (picked && draft && showImage) {
    const previousImage = existing?.props?.dividerImage ?? "";
    const selectedImage = edits.dividerImage ??
      (rasterImages.some(asset => assetRef(asset.name) === previousImage) ? previousImage : "");
    draft.props = {...draft.props,dividerKind:"image",dividerImage:selectedImage};
    delete draft.props.dividerIcon;
    delete draft.props.dividerText;
  }
  const props = draft?.props ?? {};
  const set = (key: string, value: string) => setEdits(old => ({...old,[key]:value}));
  const field = (label: string, key: string, placeholder?: string) =>
    <label className="section-library-category"><span>{label}</span>
      <input value={props[key] || ""} placeholder={placeholder} maxLength={key === "dividerText" ? 90 : undefined} onChange={event => set(key,event.target.value)} />
    </label>;
  const fixed = props.dividerFixedColor !== undefined;
  const badColour = fixed && !fixedColour.test(props.dividerFixedColor || "");
  const asCaption = props.dividerKind === "text" || props.dividerKind === "icon" || props.dividerKind === "image";
  const spacing = doc.tokens.spacing ?? [];
  const badLength = ["boxWidth","borderWidth","height","boxHeight","boxHeight@desktop","boxHeight@tablet","boxHeight@mobile"].some(key => props[key] && !cssLength.test(props[key])) ||
    ["dividerGap","dividerSpace","dividerSpaceTablet","dividerSpaceMobile"].some(key => props[key] && !cssLength.test(props[key]) && !spacing.some(token => token.slug === props[key]));
  const incomplete = badLength || badColour || (props.dividerKind === "text" && !(props.dividerText || "").trim()) ||
    (showImage && !rasterImages.some(asset => assetRef(asset.name) === props.dividerImage));
  return <section className="divider-gallery">
    <div className="divider-gallery-filter">
      <label className="section-library-category"><span>{text("dividers.family")}</span>
        <select value={family} onChange={event => {
          const selected = dividerFamilies.find(f => f === event.target.value) || "";
          setFamily(selected);
        }}>
          <option value="">{text("dividers.all")}</option>
          {dividerFamilies.map(f => <option key={f} value={f}>{text(`dividers.family.${f}`)}</option>)}
        </select>
      </label>
      <label className="section-library-category"><span>{text("dividers.search")}</span>
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} />
      </label>
    </div>
    <div className="divider-gallery-cards" role="group" aria-label={text("dividers.choices")}>
      {found.map((item, i) => {
        const n = dividerNode(item,french);
        const active = chosen?.id === item.id;
        return <button type="button" key={item.id} data-divider-specimen={item.id} aria-pressed={active}
          aria-label={localName(item)} ref={element => { if (element) refs.current.set(item.id,element); else refs.current.delete(item.id); }}
          tabIndex={active || (!found.some(r => r.id === chosen?.id) && i === 0) ? 0 : -1}
          onClick={() => choose(item)} onKeyDown={event => {
            let delta = 0;
            if (event.key === "ArrowRight" || event.key === "ArrowDown") delta = 1;
            if (event.key === "ArrowLeft" || event.key === "ArrowUp") delta = -1;
            if (!delta) return;
            event.preventDefault();
            const next = found[(i+delta+found.length)%found.length];
            choose(next);
            refs.current.get(next.id)?.focus();
          }}>
          <span className="divider-card-swatches"><Specimen node={n} doc={doc} dark={false} /><Specimen node={n} doc={doc} dark /></span>
          <span>{localName(item)}</span>
        </button>;
      })}
      {!found.length && <p>{text("dividers.noMatch")}</p>}
    </div>
    {draft && <div className="divider-gallery-detail">
      <div className="divider-selected-swatches"><Specimen node={draft} doc={doc} dark={false} labelled /><Specimen node={draft} doc={doc} dark labelled /></div>
      <div className="divider-gallery-fields">
        {draft.type === "spacer" ? <>
          {(["dividerSpace","dividerSpaceTablet","dividerSpaceMobile"] as const).map((key, index) => <label key={key} className="section-library-category">
            <span>{text((["dividers.spaceHeight","dividers.tabletHeight","dividers.mobileHeight"] as const)[index])}</span>
            <input list="divider-spacing-values" value={props[key] || ""} placeholder={props.height || "24px"} onChange={event => set(key,event.target.value)} />
          </label>)}
          <datalist id="divider-spacing-values">{spacing.map(token => <option key={token.slug} value={token.slug}>{token.value}</option>)}</datalist>
        </> : <>
          {props.dividerKind === "line" && <label className="section-library-category"><span>{text("dividers.style")}</span>
            <select value={props.dividerStyle || "solid"} onChange={event => set("dividerStyle",event.target.value)}>
              {dividerStyles.map(s => <option key={s} value={s}>{text(`dividers.style.${s}`)}</option>)}
            </select>
          </label>}
          {field(text("dividers.width"),"boxWidth","60%")}
          {props.dividerKind === "line" && field(text("dividers.thickness"),"borderWidth","2px")}
          {props.dividerKind === "shape" && <>
            {existing?.props?.boxHeight && field(text("dividers.spaceHeight"),"boxHeight")}
            {field(text("dividers.desktopHeight"),"boxHeight@desktop",text("dividers.heightInherits"))}
            {field(text("dividers.tabletHeight"),"boxHeight@tablet",text("dividers.heightInherits"))}
            {field(text("dividers.mobileHeight"),"boxHeight@mobile",text("dividers.heightInherits"))}
            <p className="divider-height-note">{text("dividers.heightNote")}</p>
          </>}
          <label className="section-library-category"><span>{text("dividers.align")}</span>
            <select value={props.dividerAlign || "center"} onChange={event => set("dividerAlign",event.target.value)}>
              <option value="start">{text("dividers.start")}</option><option value="center">{text("dividers.center")}</option><option value="end">{text("dividers.end")}</option>
            </select>
          </label>
          <label className="section-library-category"><span>{text("dividers.color")}</span>
            <select value={fixed ? fixedChoice : props.color || ""} onChange={event => {
              const colour = event.target.value;
              setEdits(old => colour === fixedChoice
                ? {...old,color:undefined,dividerFixedColor:doc.tokens.colors?.find(c => c.slug === (props.color || doc.tokens.base.text))?.value || "#243347"}
                : {...old,color:colour,dividerFixedColor:undefined});
            }}>
              <option value="">{text("dividers.siteColor")}</option>
              {props.dividerKind === "line" && <option value={fixedChoice}>{french ? "Couleur fixe" : "Fixed colour"}</option>}
              {(doc.tokens.colors ?? []).map(c => <option key={c.slug} value={c.slug}>{c.name || c.slug}</option>)}
            </select>
          </label>
          {fixed && <label className="section-library-category">
            <span>{french ? "Couleur hexadécimale" : "Hex colour"}</span>
            <input value={props.dividerFixedColor || ""} placeholder="#243347"
              aria-invalid={badColour || undefined} onChange={event => set("dividerFixedColor",event.target.value)} />
          </label>}
          {asCaption && <>
            {props.dividerKind === "text" && field(text("dividers.label"),"dividerText")}
            {field(text("dividers.gap"),"dividerGap","0.75rem")}
            <label className="section-pricing-check"><input type="checkbox" checked={showImage} onChange={event => setShowImage(event.target.checked)} />{text("dividers.useImage")}</label>
            {showImage && <label className="section-library-category"><span>{text("dividers.chooseImage")}</span>
              <select value={props.dividerImage || ""} onChange={event => set("dividerImage",event.target.value)}>
                <option value="">{text("dividers.noImage")}</option>
                {rasterImages.map(a => <option key={a.name} value={assetRef(a.name)}>{a.name}</option>)}
              </select>
            </label>}
          </>}
          <label className="section-pricing-check">
            <input type="checkbox" checked={props.dividerTopic === "true"} onChange={event => set("dividerTopic",event.target.checked ? "true" : "")} />
            {text("dividers.topic")}
          </label>
        </>}
      </div>
    </div>}
    {badLength && <p role="status">{text("dividers.invalidLength")}</p>}
    {badColour && <p role="status">{french ? "Saisissez six chiffres hexadécimaux après #." : "Enter six hexadecimal digits after #."}</p>}
    {failed && <p role="alert">{text("dividers.changed")}</p>}
    <ToolDraftActions>
      <button className="primary" type="button" disabled={!draft || incomplete}
        onClick={() => { if (draft) setFailed(!onApply(draft)); }}>
        {text(existing ? "dividers.replace" : "dividers.insert")}
      </button>
    </ToolDraftActions>
  </section>;
}
