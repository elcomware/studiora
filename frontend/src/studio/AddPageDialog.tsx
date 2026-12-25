import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { addPostTemplates, canAddPostTemplates, type Doc } from "./doc";
import { Icon } from "./icons";
import { outlineLanguages } from "./outlineItems";
import { addPageIn, duplicatePage, missingLanguages } from "./pageCopies";
import { ToolDialog } from "./ToolDialog";

/** Asks what to add, in which language, and from which page. */
export default function AddPageDialog({ doc, latest, language: wanted, onPage, onArticles, onLanguages, onClose }: {
  doc: Doc;
  latest: () => Doc | null;
  /** The language the outline is filtered by, "" for all. */
  language: string;
  onPage: (next: { doc: Doc; id: string }) => void;
  onArticles: (doc: Doc) => void;
  onLanguages: () => void;
  onClose: () => void;
}) {
  const { text, locale } = useText();
  const id = useId();
  const [kind, setKind] = useState<"page" | "article">("page");
  const [title, setTitle] = useState("");
  const [source, setSource] = useState("");
  const locales = doc.site?.locales ?? [];
  // "" is the site's own language, as on the page itself.
  const [language, setLanguage] = useState(() => locales.some(({ tag }) => tag === wanted) ? wanted : "");
  const [primary] = outlineLanguages(doc, locale);
  const originals = language ? (doc.pages ?? []).filter((page) => missingLanguages(doc, page).some(({ tag }) => tag === language)) : [];
  const canAddArticles = canAddPostTemplates(doc);
  const ready = kind === "article" ? canAddArticles : !!title.trim();
  const add = () => {
    const current = latest();
    if (!current || !ready) return;
    if (kind === "article") {
      const next = addPostTemplates(current);
      if (next) onArticles(next);
    } else {
      const copy = source ? duplicatePage(current, source, title.trim(), language) : null;
      onPage(copy ?? addPageIn(current, title.trim(), language));
    }
    onClose();
  };
  return (
    <ToolDialog className="app-dialog" title={text("studio.addPage")} icon="pageAdd" size="compact" focusId={`${id}-title`}
      dismissOnBackdrop onClose={onClose} actions={<>
        <button type="button" onClick={onClose}>{text("common.cancel")}</button>
        <button type="submit" form={id} className="primary" disabled={!ready}>{text(kind === "article" ? "studio.addArticles" : "studio.addPage")}</button>
      </>}>
      <form id={id} className="dialog-form" onSubmit={(event) => { event.preventDefault(); add(); }}>
        <fieldset className="choices dialog-tiles" aria-describedby={kind === "article" ? `${id}-kind-help` : undefined}>
          <legend>{text("studio.addKind")}</legend>
          {(["page", "article"] as const).map((value) => <label className="choice" key={value}>
            <input type="radio" name={`${id}-kind`} checked={kind === value} onChange={() => setKind(value)} />
            <Icon name={value === "page" ? "page" : "posts"} size={20} />
            <span>{text(value === "page" ? "studio.kindPage" : "studio.kindArticles")}</span>
          </label>)}
        </fieldset>
        {kind === "article" && <p id={`${id}-kind-help`} className="dialog-note">
          {text(canAddArticles ? "studio.addArticlesHelp" : "studio.addArticlesExist")}</p>}
        {kind === "page" && <>
          <div className="field">
            <label htmlFor={`${id}-title`}>{text("studio.pageTitle")}</label>
            <input id={`${id}-title`} value={title} autoComplete="off" onChange={(event) => setTitle(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor={`${id}-language`}>{text("studio.contentLanguage")}</label>
            <select id={`${id}-language`} value={language} onChange={(event) => { setLanguage(event.target.value); setSource(""); }}>
              <option value="">{primary.label}</option>
              {locales.map(({ tag, label }) => <option key={tag} value={tag}>{label || tag}</option>)}
            </select>
            {!locales.length && <small className="muted">{text("studio.addLanguageHelp")}{" "}
              <button type="button" className="link" onClick={onLanguages}>{text("studio.addLanguage")}</button></small>}
          </div>
          {originals.length > 0 && <div className="field">
            <label htmlFor={`${id}-source`}>{text("studio.addVersionOf")}</label>
            <select id={`${id}-source`} value={source} aria-describedby={`${id}-source-help`} onChange={(event) => {
              const next = originals.find((page) => page.id === event.target.value);
              // Follow the choice until the person writes a title.
              if (!title.trim() || title === originals.find((page) => page.id === source)?.title) setTitle(next?.title ?? "");
              setSource(next?.id ?? "");
            }}>
              <option value="">{text("studio.addVersionNone")}</option>
              {originals.map((page) => <option key={page.id} value={page.id}>{page.title}</option>)}
            </select>
            <small id={`${id}-source-help`} className="muted">{text("studio.addVersionHelp")}</small>
          </div>}
        </>}
      </form>
    </ToolDialog>
  );
}
