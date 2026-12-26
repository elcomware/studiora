import * as React from "react";
import { Component, useEffect, useState, type ComponentType, type ReactNode } from "react";
import { Desktop } from "../api";
import { useText } from "../i18n/InterfaceLanguage";
import type { ExtraPanel } from "./addOnExtras";
import { shell } from "../shell";
import { getNode, templateFor, type Doc, type Page } from "./doc";
import { Icon } from "./icons";
import { useWordLabel, WordField } from "./LanguageWords";
import { mirrorSides } from "./mirrorSides";
import { richTypes } from "./richtext";
import { ToolDialog } from "./ToolDialog";
import { describeLanguage, keepWord, languagesOn, menuWords, nodeFields, onPageLanguages, pageWords, primaryLabel, readWord, separateVersion, writeWord, type Word } from "./translations";

const copy = {
  en: { failed: "This screen could not open. Your project is safe, and everything else keeps working.", loading: "Loading…" },
  fr: { failed: "Cet écran n’a pas pu s’ouvrir. Votre projet est intact, et tout le reste fonctionne.", loading: "Chargement…" },
};

/** A text as the inspector shows it, for a screen that lists many. */
function WordEditor({ doc, page, word, tag, edit }: { doc: Doc; page: Page; word: Word; tag: string; edit: (change: (doc: Doc) => Doc) => void }) {
  const label = useWordLabel();
  const type = word.field.includes(":") ? undefined : getNode(doc, word.path)?.type;
  return <WordField doc={doc} pageId={page.id} path={word.path} field={word.field} tag={tag} label={label(word.field, type)}
    rich={word.field === "text" && !!type && richTypes.has(type)} edit={edit} />;
}

/** Gives the person a text as a file. The desktop asks for a folder and
 * returns where the file is, or "" when they cancel; a browser downloads it. */
async function saveFile(title: string, name: string, text: string): Promise<string> {
  if (!(await shell()).browser) return Desktop.SaveText(title, name, text);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
  return name;
}

/** What a screen of an add-on may use, contract 1 (docs/contracts). It
 * imports nothing from the app, so that the app can change underneath. */
const host = {
  contract: 1, React, Icon, WordEditor, saveFile,
  words: { describeLanguage, keepWord, languagesOn, menuWords, onPageLanguages, pageWords, primaryLabel, readWord, writeWord },
  pages: { mirrorSides, nodeFields, separateVersion, templateFor },
};
export type PanelHost = typeof host;

export type PanelProps = {
  doc: Doc; page: Page; language: string; locale: string;
  edit: (change: (doc: Doc) => Doc) => void;
  open: (page: Page, language: string, word?: Word) => void;
  /** What the person came for, when they did not just open the screen. */
  start?: "join";
};

const made = new Map<string, Promise<ComponentType<PanelProps>>>();

function load(panel: ExtraPanel) {
  const base = `/add-on/${panel.id}/${panel.version}`;
  let screen = made.get(base);
  if (!screen) {
    if (panel.styled) {
      const style = document.createElement("link");
      style.rel = "stylesheet";
      style.href = `${base}/ui.css`;
      document.head.append(style);
    }
    screen = import(/* @vite-ignore */ `${base}/ui.js`).then((module) => module.default(host) as ComponentType<PanelProps>);
    made.set(base, screen);
    // A screen that failed may work the next time.
    screen.catch(() => made.delete(base));
  }
  return screen;
}

class Guard extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

/** A screen an add-on brings, in the app's own frame. */
export default function AddOnPanel({ panel, doc, page, language, start, onChange, onOpen, onClose }: {
  panel: ExtraPanel; doc: Doc; page: Page; language: string; start?: PanelProps["start"];
  onChange: PanelProps["edit"]; onOpen: PanelProps["open"]; onClose: () => void;
}) {
  const { locale } = useText(), say = copy[locale === "fr" ? "fr" : "en"];
  const [Screen, setScreen] = useState<ComponentType<PanelProps> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let left = false;
    load(panel).then((screen) => { if (!left) setScreen(() => screen); }, () => { if (!left) setFailed(true); });
    return () => { left = true; };
  }, [panel]);
  const sorry = <p className="banner error" role="alert">{say.failed}</p>;
  return <ToolDialog title={panel.name[locale] ?? panel.name.en} icon="title" size="workspace" done onClose={onClose}>
    {failed ? sorry : !Screen ? <p className="muted" role="status">{say.loading}</p>
      : <Guard fallback={sorry}><Screen doc={doc} page={page} language={language} locale={locale} start={start} edit={onChange} open={onOpen} /></Guard>}
  </ToolDialog>;
}
