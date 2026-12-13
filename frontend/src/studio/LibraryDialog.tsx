import { useEffect, useState } from "react";
import { Desktop, errorMessage } from "../api";
import { askConfirm } from "../dialogs";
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
      if (!isNode(n)) throw new Error("The library returned something that is not an element.");
      props.onInsert(n);
      props.onClose();
    });
  const remove = (it: Item) =>
    run(async () => {
      if (
        !(await askConfirm(`Delete “${it.name}” from the library? Projects that use it keep their copy.`, {
          ok: "Delete",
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
        <h2 id="library-title">Library</h2>
        <p className="muted small">
          Sections saved here can go into any project. To add one, select it and use Format › Save to library.
        </p>
        {error && (
          <p className="banner error small" role="alert">
            {error}
          </p>
        )}
        {items === null ? (
          <p className="muted small">Loading…</p>
        ) : items.length === 0 ? (
          <p className="muted">No sections saved yet.</p>
        ) : (
          <ul className="library-list" aria-label="Saved sections">
            {items.map((it) => (
              <li key={it.id}>
                <Icon name="library" size={20} />
                <span>
                  <strong>{it.name}</strong>
                  <span className="muted small">
                    {" "}
                    {spec(it.type)?.label ?? it.type} · {new Date(it.savedAt).toLocaleDateString()}
                    {it.assets?.length ? ` · ${it.assets.length} file${it.assets.length > 1 ? "s" : ""}` : ""}
                  </span>
                </span>
                <button
                  className="btn small"
                  onClick={() => insert(it)}
                  disabled={busy || !!props.canInsert}
                  title={props.canInsert}
                >
                  Insert
                </button>
                <button className="icon-btn" aria-label={`Delete ${it.name}`} onClick={() => remove(it)} disabled={busy}>
                  <Icon name="trash" size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="actions">
          <button className="btn" onClick={props.onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
