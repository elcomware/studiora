import { useId } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { alternateLanguage, getNode, parsePath, spec, wordTokens, type DNode, type Doc } from "./doc";
import { Icon } from "./icons";
import { RichText, richTypes } from "./richtext";
import { keepWord, languagesOn, menuWords, nodeFields, onPageLanguages, readWord, writeWord, type WordState } from "./translations";
import "./languages.css";

const copy = {
  en: {
    ready: "Ready", missing: "Missing", check: "Check again", still: "It is still right", same: "Same words", sameHelp: "Use the original words in this language too",
    changed: "It was written for", original: "Original",
    fields: { richItemSummary: "Summary", richItemBadge: "Badge", richItemAlt: "Picture description", richItemAction: "Link words", fieldHelp: "Help", formThanks: "Thank-you message",
      label: "Label", description: "Description", groupTitle: "Column title", "panel.title": "Panel title", "panel.intro": "Panel text", "panel.link": "Panel link", "panel.caption": "Picture caption" } as Record<string, string>,
  },
  fr: {
    ready: "Prêt", missing: "Manquant", check: "À revoir", still: "Toujours juste", same: "Mêmes mots", sameHelp: "Garder les mots d’origine dans cette langue",
    changed: "Écrit pour", original: "Original",
    fields: { richItemSummary: "Résumé", richItemBadge: "Badge", richItemAlt: "Description de l’image", richItemAction: "Texte du lien", fieldHelp: "Aide", formThanks: "Message de remerciement",
      label: "Libellé", description: "Description", groupTitle: "Titre de colonne", "panel.title": "Titre du panneau", "panel.intro": "Texte du panneau", "panel.link": "Lien du panneau", "panel.caption": "Légende de l’image" } as Record<string, string>,
  },
};

const useCopy = () => copy[useText().locale === "fr" ? "fr" : "en"];

export function WordMark({ state }: { state: WordState }) {
  const say = useCopy();
  return <span className="word-mark" data-state={state}>{state === "ready" && <Icon name="tick" size={11} />}{say[state]}</span>;
}

/** One text in one language, with its state and the original beside it. */
export function WordField({ doc, pageId, path, field, tag, label, rich, showOriginal, edit }: {
  doc: Doc; pageId: string; path: string; field: string; tag: string; label: string; rich?: boolean; showOriginal?: boolean;
  edit: (change: (doc: Doc) => Doc) => void;
}) {
  const id = useId(), say = useCopy();
  const word = readWord(doc, pageId, path, field, tag);
  if (!word) return null;
  const write = (text: string, formatted = "") => edit((latest) => writeWord(latest, pageId, path, field, tag, { text, rich: formatted }));
  // An address follows the original until someone gives it another.
  const address = field === "page:slug";
  const long = word.original.length > 45 || word.original.includes("\n");
  return <div className="field compact word-field">
    <div className="word-field-head">{rich ? <span aria-hidden="true">{label}</span> : <label htmlFor={id}>{label}</label>}{!address && <WordMark state={word.state} />}</div>
    {showOriginal && <p className="word-original"><span>{say.original}</span> <bdi>{word.original}</bdi></p>}
    {!address && word.state === "check" && <p className="word-original"><span>{say.changed}</span> <bdi>{word.from}</bdi></p>}
    {rich ? <div lang={tag}><RichText id={id} label={label} text={word.text} rich={word.rich} hideHelp {...wordTokens(doc)} onChange={write} /></div>
      : long ? <textarea id={id} lang={tag} rows={3} dir="auto" value={word.text} onChange={(event) => write(event.target.value)} />
      : <input id={id} lang={tag} dir="auto" value={word.text} placeholder={address ? word.original : undefined}
        onChange={(event) => write(address ? event.target.value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+/, "") : event.target.value)} />}
    {!address && word.state !== "ready" && <button type="button" className="small word-keep" title={word.state === "missing" ? say.sameHelp : undefined}
      onClick={() => edit((latest) => keepWord(latest, pageId, path, field, tag))}>{word.state === "missing" ? say.same : say.still}</button>}
  </div>;
}

/** The words of the selected element, or of the menu it shows, in the other
 * languages of the page. The language on the canvas comes first. */
export default function LanguageWords({ doc, path, node, language, latest, onChange }: {
  doc: Doc; path: string; node: DNode; language: string; latest: () => Doc | null; onChange: (doc: Doc) => void;
}) {
  const { caption } = useText(), say = useCopy();
  const place = parsePath(path);
  const page = place?.scope === "page" ? doc.pages?.find((item) => item.id === place.id) : undefined;
  if (page && alternateLanguage(doc, page)) return null;
  const languages = page ? languagesOn(doc, page) : onPageLanguages(doc);
  const menu = node.type === "menu" ? doc.menus?.find((item) => item.id === node.props?.menu) : undefined;
  const fields = nodeFields(node);
  if (!languages.length || !fields.length && !menu) return null;
  const edit = (change: (doc: Doc) => Doc) => {
    const current = latest();
    if (!current || getNode(current, path)?.type !== node.type) return;
    const next = change(current);
    if (next !== current) onChange(next);
  };
  const named = (field: string) => {
    const own = spec(node.type)?.fields.find((item) => item.key === field)?.label;
    return own ? caption(own) : say.fields[field] ?? field;
  };
  return <>{[...languages].sort((a, b) => Number(b.tag === language) - Number(a.tag === language)).map(({ tag, label }) =>
    <fieldset key={tag} className="language-words" data-shown={tag === language || undefined}>
      <legend><bdi>{label}</bdi></legend>
      {fields.map((field) => <WordField key={field} doc={doc} pageId={page?.id ?? ""} path={path} field={field} tag={tag} label={named(field)}
        rich={field === "text" && richTypes.has(node.type)} edit={edit} />)}
      {menu && menuWords(menu, path, tag).map(({ field, original }) => {
        const key = field.slice(field.lastIndexOf(":") + 1);
        return <WordField key={field} doc={doc} pageId="" path={path} field={field} tag={tag} label={key === "label" ? original : say.fields[key]} showOriginal={key !== "label"} edit={edit} />;
      })}
    </fieldset>)}</>;
}
