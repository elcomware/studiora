import { useEffect, useId, useState } from "react";
import { Desktop, errorMessage } from "../api";
import { useText } from "../i18n/InterfaceLanguage";
import { browseLibrary, libraryBrowseKey, parseLibraryBrowse, rememberLibraryItem } from "./libraryBrowse";
import type { SectionWriteStatus } from "./trayCommit";
import { librarySaved } from "./librarySave";
import "./library-browse.css";

const copy = {
  en: {
    modes: "Section sources", prefabs: "Prefabs", saved: "Saved", recent: "Recent", insert: "Insert",
    busy: "Inserting the saved section…", changed: "This gap changed. Close the library and choose the spot again.",
    conflict: "The saved page changed. Close the library and review the saved page before inserting.",
    unverified: "I couldn’t confirm the insert. Review the saved page before trying again.",
    rejected: "This section could not be inserted here. Check its content in the library.",
    "save-first": "Save the current changes before inserting a saved section.",
  },
  fr: {
    modes: "Sources des sections", prefabs: "Modèles", saved: "Enregistrées", recent: "Récentes", insert: "Insérer",
    busy: "Insertion de la section enregistrée…", changed: "L’emplacement a changé. Fermez la bibliothèque et choisissez-le de nouveau.",
    conflict: "La page enregistrée a changé. Fermez la bibliothèque et vérifiez-la avant l’insertion.",
    unverified: "Impossible de confirmer l’insertion. Vérifiez la page enregistrée avant de réessayer.",
    rejected: "Impossible d’insérer cette section ici. Vérifiez son contenu dans la bibliothèque.",
    "save-first": "Enregistrez les modifications avant d’insérer une section enregistrée.",
  },
};
export const gapLibraryCopy = (locale: string) => copy[locale === "fr" ? "fr" : "en"];

export default function SavedGapSections({ mode, busy, onInsert }: {
  mode: "saved" | "recent"; busy: boolean; onInsert: (itemId: string) => Promise<SectionWriteStatus>;
}) {
  const { text, date, locale } = useText();
  const labels = gapLibraryCopy(locale);
  const queryId = useId();
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<Awaited<ReturnType<typeof Desktop.OrdinaryLibrarySections>>>(null);
  const [loadError, setLoadError] = useState("");
  const [status, setStatus] = useState<Exclude<SectionWriteStatus, "committed">>();
  const [prefs] = useState(() => {
    try { return parseLibraryBrowse(localStorage.getItem(libraryBrowseKey)); }
    catch { return parseLibraryBrowse(null); }
  });
  useEffect(() => {
    let mounted = true;
    void librarySaved().then(() => Desktop.OrdinaryLibrarySections()).then(result => {
      if (mounted) setItems(result ?? []);
    }, error => { if (mounted) setLoadError(errorMessage(error)); });
    return () => { mounted = false; };
  }, []);
  const results = browseLibrary((items ?? []).map(item => ({ ...item, label: labels.saved })), mode === "recent" ? mode : "all", query, prefs);
  const insert = async (id: string) => {
    setStatus(undefined);
    const outcome = await onInsert(id);
    if (outcome !== "committed") {
      setStatus(outcome);
      return;
    }
    try {
      const latest = parseLibraryBrowse(localStorage.getItem(libraryBrowseKey));
      localStorage.setItem(libraryBrowseKey, JSON.stringify(rememberLibraryItem(latest, id)));
    } catch { /* This preference is not part of the saved project. */ }
  };
  return <div className="library-browse">
    <label className="field compact" htmlFor={queryId}>{text("library.search")}
      <input id={queryId} type="search" value={query} disabled={busy} onChange={event => setQuery(event.target.value)} />
    </label>
    {loadError ? <p className="banner error small" role="alert">{loadError}</p>
      : items === null ? <p role="status">{text("project.loading")}</p>
      : results.length === 0 ? <p role="status">{text(query ? "library.noMatches" : mode === "recent" ? "library.noRecent" : "library.empty")}</p>
      : <ul className="library-list" aria-label={text("library.savedSections")}>
        {results.map(item => <li key={item.id}>
          <span><strong>{item.name}</strong><br />{date.format(new Date(item.savedAt))}</span>
          <button className="btn small" type="button" aria-label={`${labels.insert} ${item.name}`}
            disabled={busy || status === "conflict" || status === "unverified"}
            onClick={() => void insert(item.id)}>{labels.insert}</button>
        </li>)}
      </ul>}
    {busy && <p role="status">{labels.busy}</p>}
    {status && <p className="banner error small" role="alert">{labels[status]}</p>}
  </div>;
}
