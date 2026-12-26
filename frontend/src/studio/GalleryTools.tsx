import { useId, type ReactNode } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { CardFilterFields } from "./CardFilterFields";
import { colourToken } from "./customColour";
import { getNode, setProp, type DNode, type Doc } from "./doc";
import { PaidNote } from "./PaidNote";
import { usePaidTools } from "./paidTools";
import { canOpenPhotos, choosePhotoViewer, everything, filterLabelsNear, photoViewers, setFilterButton, viewerColours, type PhotoViewer } from "./photoViewer";
import { PrecisionColour } from "./PrecisionColour";
import "./background-choice.css";
import "./gallery-tools.css";

const words = {
  en: {
    title: "When a visitor clicks a photo", looks: { "": "Nothing", panel: "Card", wide: "Wide panel", toolbar: "Bar on top", simple: "Simple" },
    hint: "The photo opens large, with the words beside it. Visitors go on with the arrows, the arrow keys or a swipe. Works on the published site and in the live preview.",
    linked: "A photo that is a link keeps its link.",
    sign: "Show a small arrow on each photo", original: "Link to the full picture",
    colours: { viewerBackground: "Panel", viewerColor: "Words", viewerAccent: "Accent", viewerMat: "Behind the photo" },
    button: "Filters the elements nearby", none: "No, it is a link", all: "Shows everything", gone: "no longer used",
    buttonHint: "Visitors see only the elements with this label. The first button of the row starts chosen: give it the colours of a chosen button.",
    count: "Show how many elements are visible", countHint: "The number in this text follows the filter.",
  },
  fr: {
    title: "Quand un visiteur clique sur une photo", looks: { "": "Rien", panel: "Carte", wide: "Grand panneau", toolbar: "Barre en haut", simple: "Simple" },
    hint: "La photo s’ouvre en grand, avec les mots placés à côté. Les visiteurs continuent avec les flèches, le clavier ou en glissant le doigt. Actif sur le site publié et dans l’aperçu en direct.",
    linked: "Une photo qui est un lien garde son lien.",
    sign: "Afficher une petite flèche sur chaque photo", original: "Lien vers l’image entière",
    colours: { viewerBackground: "Panneau", viewerColor: "Mots", viewerAccent: "Accent", viewerMat: "Derrière la photo" },
    button: "Filtre les éléments proches", none: "Non, c’est un lien", all: "Affiche tout", gone: "plus utilisée",
    buttonHint: "Les visiteurs ne voient que les éléments avec cette étiquette. Le premier bouton de la rangée est choisi au départ : donnez-lui les couleurs d’un bouton choisi.",
    count: "Afficher le nombre d’éléments visibles", countHint: "Le nombre dans ce texte suit le filtre.",
  },
};

// A small drawing of each look: the panel, the photo, the words and buttons.
const drawings: Record<PhotoViewer, ReactNode> = {
  "": <path d="M8 5h20v18H8z" fill="none" stroke="currentColor" strokeDasharray="2 2" />,
  panel: <><path d="M6 2h24v24H6z" opacity=".25" /><path d="M8 7h20v11H8zM8 20h9v2H8zM8 4h4v1H8zM21 20h3v3h-3zM25 20h3v3h-3z" /></>,
  wide: <><path d="M1 4h34v21H1z" opacity=".25" /><path d="M1 4h34v15H1zM12 21h12v2H12zM3 20.500h5v3H3zM28 20.500h5v3h-5z" /></>,
  toolbar: <><path d="M1 3h34v23H1z" opacity=".25" /><path d="M3 8h30v14H3zM3 4.500h8V7H3zM23 4.500h2.500V7H23zM26.7 4.500h2.500V7h-2.500zM30.4 4.500h2.500V7h-2.500zM3 23.500h11v1H3z" /></>,
  simple: <><path d="M5 2h26v24H5z" opacity=".25" /><path d="M7 4h8v3H7zM7 9h22v12H7zM7 23h13v1.500H7z" /></>,
};

type Props = { doc: Doc; path: string; node: DNode; latest: () => Doc | null; onChange: (doc: Doc) => void };

/** What makes a gallery work for visitors: photos that open, and a filter
 * with buttons of its own or the author's. */
export default function GalleryTools(props: Props) {
  const { doc, path, node, latest, onChange } = props;
  const id = useId();
  const { locale, text } = useText();
  const copy = words[locale === "fr" ? "fr" : "en"];
  const closed = usePaidTools().state !== "open";
  const p = node.props ?? {};
  const edit = (change: (doc: Doc) => Doc) => {
    const current = latest();
    if (!current || getNode(current, path)?.type !== node.type) return;
    const next = change(current);
    if (next !== current) onChange(next);
  };
  const box = (key: string, label: string, hint?: string) => <div className="field">
    <label className="section-pricing-check"><input type="checkbox" checked={p[key] === "true"} aria-describedby={hint && `${id}-${key}`}
      onChange={event => { const value = event.target.checked ? "true" : ""; edit(current => setProp(current, path, key, value)); }} />{label}</label>
    {hint && <p className="muted small" id={`${id}-${key}`}>{hint}</p>}
  </div>;
  const look = (p.photoViewer ?? "") as PhotoViewer;
  const show = p.filterShow ?? "";
  const labels = node.type === "button" || node.type === "paragraph" ? filterLabelsNear(doc, path) : undefined;
  return <>
    <CardFilterFields {...props} />
    {canOpenPhotos(node) && <div className="background-choice gallery-tools">
      <fieldset>
        <legend>{copy.title}</legend>
        <div className="background-choice-modes">
          {photoViewers.map(value => <label key={value} data-checked={look === value || undefined}>
            <input type="radio" name={`${id}-look`} value={value} checked={look === value} onChange={() => edit(current => choosePhotoViewer(current, path, value))} />
            <svg viewBox="0 0 36 28" width="36" height="28" fill="currentColor" aria-hidden="true">{drawings[value]}</svg>
            <span>{copy.looks[value]}</span>
          </label>)}
        </div>
      </fieldset>
      {look && <>
        <p className="muted small">{copy.hint} {copy.linked}</p>
        {box("viewerSign", copy.sign)}
        {box("viewerOriginal", copy.original)}
        {viewerColours.map(key => <div className="field compact background-choice-colour" key={key}>
          <span>{copy.colours[key]}</span>
          <PrecisionColour label={copy.colours[key]} usePalette value={doc.tokens.colors?.find(colour => colour.slug === p[key])?.value}
            palette={{ id: `${id}-${key}`, slug: p[key] ?? "", colours: doc.tokens.colors ?? [], standard: text("style.default"),
              onPick: slug => edit(current => setProp(current, path, key, slug)) }}
            onApply={hex => edit(current => {
              const next = colourToken(current, hex);
              return next ? setProp(next.doc, path, key, next.slug) : current;
            })} />
        </div>)}
      </>}
    </div>}
    {node.type === "button" && (show || !closed && labels) && <div className="field">
      <label htmlFor={`${id}-show`}>{copy.button}</label>
      <select id={`${id}-show`} value={show} aria-describedby={`${id}-show-hint`}
        onChange={event => { const label = event.target.value; edit(current => setFilterButton(current, path, label)); }}>
        <option value="">{copy.none}</option>
        {(!closed || show === everything) && <option value={everything}>{copy.all}</option>}
        {(closed ? [] : labels ?? []).map(label => <option key={label}>{label}</option>)}
        {show && show !== everything && (closed || !labels?.includes(show)) && <option value={show}>{closed ? show : `${show} (${copy.gone})`}</option>}
      </select>
      <p className="muted small" id={`${id}-show-hint`}>{copy.buttonHint}</p>
      {closed && <PaidNote tool="filters" />}
    </div>}
    {node.type === "paragraph" && (p.filterCount || !closed && labels && /\d/.test(p.text ?? "")) && box("filterCount", copy.count, copy.countHint)}
  </>;
}
