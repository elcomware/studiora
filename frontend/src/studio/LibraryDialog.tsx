import { useEffect, useState } from "react";
import { Desktop, errorMessage } from "../api";
import { askConfirm } from "../dialogs";
import { useText } from "../i18n/InterfaceLanguage";
import { isNode } from "./clipboard";
import { spec, type DNode } from "./doc";
import { Icon } from "./icons";

// LibraryDialog: sections saved for every project (R23, atlas screen 43).
// Insert puts one after the selection, with the images and videos it uses
// copied into this project; Delete removes it from the library.
export function LibraryDialog(props: {
  dir: string;
  canInsert: string | undefined;
  onInsert: (n: DNode) => void;
  onClose: () => void;
}) {
  const { text, date, number, caption } = useText();
  type Item = NonNullable<Awaited<ReturnType<typeof Desktop.LibraryItems>>>[number];
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = () =>
    Desktop.LibraryItems()
      .then((v) => setItems(v ?? []))
      .catch((e) => setError(errorMessage(e)));
  useEffect(() => {
    refresh();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) =>
      e.key === "Escape" && !(e.target as Element | null)?.closest?.(".app-dialog") && props.onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [props]);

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
      props.onInsert(n);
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
      await refresh();
    });

  return (
    <div className="modal-backdrop" role="presentation" onClick={props.onClose}>
      <div
        className="modal library"
        role="dialog"
        aria-modal="true"
        aria-labelledby="library-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="library-title">{text("library.title")}</h2>
        <p className="muted small">{text("library.intro")}</p>
        {error && (
          <p className="banner error small" role="alert">
            {error}
          </p>
        )}
        {items === null ? (
          <p className="muted small">{text("project.loading")}</p>
        ) : items.length === 0 ? (
          <p className="muted">{text("library.empty")}</p>
        ) : (
          <ul className="library-list" aria-label={text("library.savedSections")}>
            {items.map((it) => (
              <li key={it.id}>
                <Icon name="library" size={20} />
                <span>
                  <strong>{it.name}</strong>
                  <span className="muted small">
                    {" "}
                    {caption(spec(it.type)?.label ?? it.type)} · {date.format(new Date(it.savedAt))}
                    {it.assets?.length
                      ? ` · ${text(it.assets.length === 1 ? "library.assetOne" : "library.assetMany", { count: number.format(it.assets.length) })}`
                      : ""}
                  </span>
                </span>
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
        <div className="actions">
          <button className="btn" onClick={props.onClose}>
            {text("common.close")}
          </button>
        </div>
      </div>
    </div>
  );
}
