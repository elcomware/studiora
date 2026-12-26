import { lazy, Suspense, useMemo, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { alternateLanguage, primaryLanguage, updateSite, type Doc, type Page } from "./doc";
import { useAddOnExtras } from "./addOnExtras";
import { Icon } from "./icons";
import { usePaidTools } from "./paidTools";
import { canAddLanguage, languagesOn, pageWords, primaryLabel, separateVersion, type Word } from "./translations";
import "./languages.css";

const AddOnPanel = lazy(() => import("./AddOnPanel"));

const copy = {
  en: {
    bar: "Page language", add: "Add a language", next: "Next text to translate", done: "Everything on this page is translated",
    missing: (n: number) => n === 1 ? "1 text to translate" : `${n} texts to translate`,
    check: (n: number) => n === 1 ? "1 to check again" : `${n} to check again`,
    visible: "Visitors see it", visibleHelp: "Off while a language is being prepared: you keep seeing it here, and exports leave it out.",
    left: (language: string, n: number) => `${language}, ${n} to do`,
    join: "Put all languages on one page", joinHelp: "This project still has a page for each language. Join them, and each page holds all its languages.",
  },
  fr: {
    bar: "Langue de la page", add: "Ajouter une langue", next: "Texte suivant à traduire", done: "Tout est traduit sur cette page",
    missing: (n: number) => n === 1 ? "1 texte à traduire" : `${n} textes à traduire`,
    check: (n: number) => n === 1 ? "1 à revoir" : `${n} à revoir`,
    visible: "Visible par les visiteurs", visibleHelp: "Désactivé pendant la préparation d’une langue : vous la voyez ici, mais les exports l’ignorent.",
    left: (language: string, n: number) => `${language}, ${n} à faire`,
    join: "Réunir les langues sur une page", joinHelp: "Ce projet a encore une page par langue. Réunissez-les : chaque page contiendra toutes ses langues.",
  },
};

/** The languages of the open page. Choosing one shows the page in it, or
 * opens the separate page that holds that version. */
export default function LanguageBar({ doc, page, language, selected, onLanguage, onOpen, onWord, onChange, onAdd }: {
  doc: Doc; page: Page; language: string; selected: string;
  onLanguage: (tag: string) => void;
  onOpen: (page: Page) => void;
  onWord: (word: Word) => void;
  onChange: (change: (doc: Doc) => Doc) => void;
  onAdd: () => void;
}) {
  const { locale, number } = useText();
  const say = copy[locale === "fr" ? "fr" : "en"];
  const extras = useAddOnExtras(), panels = extras.panels.filter((panel) => panel.place === "languages");
  const paid = usePaidTools();
  const [open, setOpen] = useState(""), [joining, setJoining] = useState(false);
  const opened = panels.find((panel) => panel.id === open);
  const root = doc.pages?.find((item) => item.id === page.translationOf) ?? page;
  const held = useMemo(() => languagesOn(doc, root).map((item) => ({ ...item, words: pageWords(doc, root, item.tag) })), [doc, root]);
  const separate = (doc.site?.locales ?? []).flatMap((item) => {
    const version = separateVersion(doc, root, item.tag);
    return version ? [{ ...item, version }] : [];
  });
  if (!held.length && !separate.length) return null;
  const joiner = doc.pages?.some((item) => item.translationOf) ? panels[0] : undefined;
  const lockedJoin = !joiner && separate.length > 0 && extras.known && paid.state !== "hidden";
  const own = alternateLanguage(doc, page);
  const show = (tag: string) => {
    if (page !== root) onOpen(root);
    onLanguage(tag);
  };
  const tabs = [
    { tag: primaryLanguage(doc), label: primaryLabel(doc), on: page === root && !language, left: 0, choose: () => show("") },
    ...(doc.site?.locales ?? []).flatMap(({ tag }) => {
      const here = held.find((item) => item.tag === tag), apart = separate.find((item) => item.tag === tag);
      return here ? [{ tag, label: here.label, on: page === root && language === tag,
        left: here.words.filter((word) => word.state !== "ready").length, choose: () => show(tag) }]
        : apart ? [{ tag, label: apart.label, on: own === tag, left: 0, choose: () => onOpen(apart.version) }] : [];
    }),
  ];
  const active = page === root ? held.find((item) => item.tag === language) : undefined;
  const todo = active?.words.filter((word) => word.state !== "ready") ?? [];
  const missing = todo.filter((word) => word.state === "missing").length, check = todo.length - missing;
  const next = () => {
    const words = active!.words, from = words.reduce((last, word, index) => word.path === selected && selected ? index : last, -1);
    const word = [...words.slice(from + 1), ...words.slice(0, from + 1)].find((item) => item.state !== "ready");
    if (word) onWord(word);
  };
  return <><div className="language-bar">
    <div className="language-tabs" role="group" aria-label={say.bar}>
      {tabs.map((tab) => <button key={tab.tag} type="button" aria-pressed={tab.on} lang={tab.tag} onClick={tab.choose}
        aria-label={tab.left ? say.left(tab.label, tab.left) : undefined}>
        <bdi>{tab.label}</bdi>{tab.left > 0 && <small>{number.format(tab.left)}</small>}
      </button>)}
      {canAddLanguage(doc, extras.permissions) && <button type="button" className="language-add" aria-label={say.add} title={say.add} onClick={onAdd}><Icon name="new" size={13} /></button>}
    </div>
    {active && <>
      <span className="language-todo" role="status">
        {todo.length ? [missing && say.missing(missing), check && say.check(check)].filter(Boolean).join(", ") : <><Icon name="tick" size={13} /> {say.done}</>}
      </span>
      {todo.length > 0 && <button type="button" className="language-next" onClick={next}>{say.next} <Icon name="forward" size={11} /></button>}
      <label className="language-visible" title={say.visibleHelp}>
        <input type="checkbox" role="switch" checked={!active.hidden} onChange={(event) => {
          const { checked } = event.target;
          onChange((latest) => updateSite(latest, { locales: latest.site?.locales?.map(({ hidden: _, ...item }) =>
            item.tag !== active.tag ? { ...item, ...(_ && { hidden: _ }) } : checked ? item : { ...item, hidden: true }) }));
        }} />{say.visible}
      </label>
    </>}
    {(joiner || lockedJoin) && <button type="button" className="language-next language-panel language-join" title={say.joinHelp} aria-haspopup="dialog"
      onClick={() => { if (!joiner) return paid.show("languages"); setJoining(true); setOpen(joiner.id); }}>
      <Icon name={joiner ? "page" : "lock"} size={13} /> {say.join}</button>}
    {held.length > 0 && panels.map((panel) => <button key={panel.id} type="button" className="language-next language-panel" onClick={() => { setJoining(false); setOpen(panel.id); }}>
      <Icon name="title" size={13} /> {panel.name[locale] ?? panel.name.en}</button>)}
  </div>
    {opened && <Suspense fallback={null}>
      <AddOnPanel panel={opened} doc={doc} page={root} language={language} start={joining ? "join" : undefined} onChange={onChange} onClose={() => setOpen("")}
        onOpen={(at, tag, word) => { setOpen(""); if (at.id !== page.id) onOpen(at); onLanguage(tag); if (word) onWord(word); }} />
    </Suspense>}
  </>;
}
