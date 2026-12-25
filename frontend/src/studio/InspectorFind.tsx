import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "./icons";
import "./inspector-find.css";

const labels = {
  en: { find: "Find a setting", changed: "Changed", only: "Only what is changed", clear: "Clear the search",
    none: "No setting matches.", untouched: "Nothing is changed here yet.", count: (n: number) => n === 1 ? "1 setting found" : `${n} settings found` },
  fr: { find: "Chercher un réglage", changed: "Modifiés", only: "Seulement ce qui est modifié", clear: "Effacer la recherche",
    none: "Aucun réglage ne correspond.", untouched: "Rien n’est encore modifié ici.", count: (n: number) => n === 1 ? "1 réglage trouvé" : `${n} réglages trouvés` },
} as const;

/** While someone looks for a setting every tab shows, with its sections open. */
export const Finding = createContext(false);
export const useFinding = () => useContext(Finding);

/** Capitals and accents never keep a word from being found. */
export const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase();

// The words a person reads on a setting: its label and the names of its
// controls. The choices of a list are left out, or "default" finds them all.
const named = "label, legend, button, summary, .property-label, .section-label, [aria-label]";
function wordsOf(row: Element): string {
  return [row, ...row.querySelectorAll(named)].filter((part) => part.matches(named)).flatMap((part) => [
    part.getAttribute("aria-label") ?? "",
    [...part.childNodes].filter((node) => !(node instanceof Element && node.matches("select, input, textarea"))).map((node) => node.textContent).join(" "),
  ]).join(" ");
}

const changedMark = ".value-origin-mark, .spacing-edge[data-set], [data-changed]";

/** Marks every setting that does not fit, and says how many do. */
export function sift(root: Element, query: string, changedOnly: boolean): number {
  const words = plain(query).split(/\s+/).filter(Boolean);
  let found = 0;
  const fits = (row: Element, title: string) => {
    if (changedOnly && !row.matches(changedMark) && !row.querySelector(changedMark)) return false;
    const text = plain(`${title} ${wordsOf(row)}`);
    return words.every((word) => text.includes(word));
  };
  const show = (element: Element, visible: boolean) => { element.toggleAttribute("data-sifted-out", !visible); return visible; };
  for (const pane of root.querySelectorAll(".inspector-pane")) {
    let shown = 0;
    for (const child of pane.children) {
      if (!child.matches(".property-section")) {
        if (show(child, fits(child, ""))) shown++;
        continue;
      }
      const title = child.querySelector("summary > span")?.textContent ?? "";
      let rows = 0;
      for (const row of child.querySelectorAll(":scope > .property-section-fields > :not(.property-section-reset)")) if (show(row, fits(row, title))) rows++;
      show(child, rows > 0);
      shown += rows;
    }
    show(pane, shown > 0);
    found += shown;
  }
  return found;
}

/** The search in the inspector's own bar, so that settings lose no room to it.
 * It stays while the selection changes. */
export default function FindSetting({ query, changedOnly, onFind }: {
  query: string; changedOnly: boolean; onFind: (next: { find?: string; changedOnly?: boolean }) => void;
}) {
  const copy = labels[useText().locale];
  const input = useRef<HTMLInputElement>(null);
  return <div className="inspector-find" role="search">
    <Icon name="search" size={14} />
    <input ref={input} type="search" value={query} placeholder={copy.find} aria-label={copy.find} title={copy.find} autoComplete="off" spellCheck={false}
      onChange={(event) => onFind({ find: event.target.value })}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !query) return;
        event.preventDefault();
        event.stopPropagation();
        onFind({ find: "" });
      }} />
    {query && <button type="button" className="inspector-find-clear" aria-label={copy.clear} title={copy.clear}
      onClick={() => { onFind({ find: "" }); input.current?.focus(); }}><span aria-hidden="true">×</span></button>}
    <button type="button" className="inspector-find-changed" aria-pressed={changedOnly} title={copy.only} aria-label={copy.only}
      onClick={() => onFind({ changedOnly: !changedOnly })}><i aria-hidden="true" /><span>{copy.changed}</span></button>
  </div>;
}

/** Shows what was found, and says how much that is. */
export function Found({ body, query, changedOnly }: { body: RefObject<HTMLElement>; query: string; changedOnly: boolean }) {
  const copy = labels[useText().locale];
  const [found, setFound] = useState<number | null>(null);
  const active = query.trim() !== "" || changedOnly;
  useEffect(() => {
    const root = body.current;
    if (!root || !active) {
      root?.querySelectorAll("[data-sifted-out]").forEach((row) => row.removeAttribute("data-sifted-out"));
      setFound(null);
      return;
    }
    const run = () => setFound(sift(root, query, changedOnly));
    run();
    // Rows come and go as settings change; the marks themselves are attributes.
    const watch = new MutationObserver(run);
    watch.observe(root, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, [body, query, changedOnly, active]);
  return <p className={found === 0 ? "muted small inspector-find-none" : "inspector-find-count"} role="status">
    {found === null ? "" : found ? copy.count(found) : changedOnly && !query.trim() ? copy.untouched : copy.none}</p>;
}

/** The name of a tab above what was found in it. */
export function FoundIn({ children }: { children: ReactNode }) {
  return useFinding() ? <strong className="inspector-found-in">{children}</strong> : null;
}
