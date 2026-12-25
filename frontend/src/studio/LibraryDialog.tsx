import { useEffect, useId, useMemo, useState } from "react";
import { Desktop, errorMessage } from "../api";
import { askConfirm } from "../dialogs";
import { useText } from "../i18n/InterfaceLanguage";
import { isNode } from "./clipboard";
import { spec, type DNode } from "./doc";
import { Icon } from "./icons";
import { librarySaved } from "./librarySave";
import { ToolDialog } from "./ToolDialog";
import { browseLibrary, libraryBrowseKey, parseLibraryBrowse, rememberLibraryItem, toggleLibraryFavourite,
  type LibraryBrowse, type LibraryBrowseMode } from "./libraryBrowse";
import "./library-browse.css";

// LibraryDialog: sections saved for every project (R23, atlas screen 43).
// Insert puts one after the selection, with the images and videos it uses
// copied into this project; Delete removes it from the library.
export function LibraryDialog(props: {
  dir: string;
  canInsert: string | undefined;
  onInsert: (n: DNode) => boolean;
  onClose: () => void;
}) {
  const { text, date, number, caption } = useText();
  type Item = NonNullable<Awaited<ReturnType<typeof Desktop.LibraryItems>>>[number];
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const search = useId();
  const [mode, setMode] = useState<LibraryBrowseMode>("all");
  const [query, setQuery] = useState("");
  const [prefs, setPrefs] = useState(() => {
    try { return parseLibraryBrowse(localStorage.getItem(libraryBrowseKey)); }
    catch { return parseLibraryBrowse(null); }
  });
  const display = useMemo(() => browseLibrary((items ?? []).map(it => ({
    ...it, label: caption(spec(it.type)?.label ?? it.type),
  })), mode, query, prefs), [items, caption, mode, query, prefs]);
  const remember = (change: (previous: LibraryBrowse) => LibraryBrowse) => {
    let next = change(prefs);
    try {
      const stored = localStorage.getItem(libraryBrowseKey);
      if (stored !== null) next = change(parseLibraryBrowse(stored));
      localStorage.setItem(libraryBrowseKey, JSON.stringify(next));
    } catch { /* The library and current view still work without local storage. */ }
    setPrefs(next);
  };
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === libraryBrowseKey) setPrefs(parseLibraryBrowse(event.newValue));
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const refresh = () =>
    librarySaved()
      .then(() => Desktop.LibraryItems())
      .then((v) => setItems(v ?? []))
      .catch((e) => setError(errorMessage(e)));
  useEffect(() => {
    refresh();
  }, []);
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await f();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const insert = (it: Item) =>
    run(async () => {
      const n: unknown = await Desktop.InsertFromLibrary(props.dir, it.id);
      if (!isNode(n)) throw new Error(text("library.invalid"));
      if (!props.onInsert(n)) throw new Error(text("library.insertionChanged"));
      remember(previous => rememberLibraryItem(previous, it.id));
      props.onClose();
    });
  const remove = (it: Item) =>
    run(async () => {
      if (
        !(await askConfirm(text("library.deleteAsk", { name: it.name }), {
          ok: text("history.delete"),
          danger: true,
        }))
      )
        return;
      await Desktop.RemoveFromLibrary(it.id);
      remember(previous => ({ favourites: previous.favourites.filter(f => f !== it.id),
        recent: previous.recent.filter(f => f !== it.id) }));
      await refresh();
    });

  return (
    <ToolDialog title={text("library.title")} hint={text("library.intro")} icon="library" onClose={props.onClose} done>
      {error && (
        <p className="banner error small" role="alert">
          {error}
        </p>
      )}
      {!!items?.length && <div className="library-browse">
        <label className="field compact" htmlFor={search}>{text("library.search")}
          <input type="search" id={search} value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <div className="library-filters" role="group" aria-label={text("library.show")}>
          {(["all", "favourites", "recent"] as const).map(view => <button key={view} type="button" className="btn small"
            aria-pressed={mode === view} onClick={() => setMode(view)}>{text(`library.view.${view}`)}</button>)}
        </div>
      </div>}
      {items === null ? (
        <p className="muted small">{text("project.loading")}</p>
      ) : items.length === 0 ? (
        <p className="muted">{text("library.empty")}</p>
      ) : !display.length ? (
        <p className="muted small" role="status">{text(query.trim() ? "library.noMatches" :
          mode === "recent" ? "library.noRecent" : "library.noViewMatches")}</p>
      ) : (
        <ul className="library-list" aria-label={text("library.savedSections")}>
          {display.map((it) => (
            <li key={it.id}>
              <Icon name="library" size={20} />
              <span>
                <strong>{it.name}</strong>
                <span className="muted small">
                  {" "}
                  {it.label} · {date.format(new Date(it.savedAt))}
                  {it.assets?.length
                    ? ` · ${text(it.assets.length === 1 ? "library.assetOne" : "library.assetMany", { count: number.format(it.assets.length) })}`
                    : ""}
                </span>
              </span>
              <button type="button" className="icon-btn library-favourite" disabled={busy}
                aria-label={text("library.favouriteNamed", { name: it.name })}
                title={text("library.favouriteNamed", { name: it.name })}
                aria-pressed={prefs.favourites.includes(it.id)}
                onClick={() => remember(previous => toggleLibraryFavourite(previous, it.id))}>
                <Icon name="star" size={16} />
              </button>
              <button
                className="btn small"
                onClick={() => insert(it)}
                disabled={busy || !!props.canInsert}
                title={props.canInsert}
              >
                {text("library.insert")}
              </button>
              <button
                className="icon-btn"
                aria-label={text("history.deleteNamed", { name: it.name })}
                onClick={() => remove(it)}
                disabled={busy}
              >
                <Icon name="trash" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </ToolDialog>
  );
}

export default LibraryDialog;
