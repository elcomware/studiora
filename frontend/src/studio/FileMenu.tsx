import { useEffect, useRef, useState } from "react";
import brandIcon from "../assets/studiora-icon.png";
import { Desktop, errorMessage, type RecentEntry, type Workspace } from "../api";
import { askConfirm, askText } from "../dialogs";
import { Icon, type IconName } from "./icons";
import type { Live } from "./live";
import { version } from "../../package.json";

// FileMenu: the File tab's drop-down, for what concerns the project as a
// whole rather than the design. Commands on the left with large icons; the
// right pane shows recent projects, or the detail of the item pointed at
// (the atlas File menu, screen 18).

export type Pane = "recent" | "live" | "history" | "info" | "help" | "about";

export function FileMenu(props: {
  ws: Workspace;
  pages: number;
  revision: number;
  saved: boolean;
  live: Live | null;
  onClose: () => void;
  onSave: () => void;
  onExport: () => void;
  onFind: () => void;
  onPrefs: () => void;
  onBack: () => void;
  onNew: () => void;
  onOpen: () => void;
  onOpenRecent: (dir: string) => void;
  onRestored: () => void;
  // initialPane opens the menu on a pane other than Recent (the "?" button opens Help).
  initialPane?: Pane;
}) {
  const [pane, setPane] = useState<Pane>(props.initialPane ?? "recent");
  const [recent, setRecent] = useState<RecentEntry[] | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const { ws } = props;
  const home = ws.targets?.find((t) => t.home);
  const close = useRef(props.onClose);
  close.current = props.onClose;

  useEffect(() => {
    Desktop.Recent()
      .then((r) => setRecent((r ?? []).filter((e) => e.dir !== ws.dir)))
      .catch(() => setRecent([]));
  }, [ws.dir]);

  // Escape or a click outside the menu (the File tab aside) closes it.
  useEffect(() => {
    // A dialog the menu opened (naming a version, say) is not outside it.
    const inDialog = (t: EventTarget | null) => !!(t as Element | null)?.closest?.(".modal-backdrop");
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !inDialog(e.target) && close.current();
    const onDown = (e: MouseEvent) => {
      const t = e.target as Element;
      if (!box.current?.contains(t) && !t.closest?.(".ribbon-file") && !inDialog(t)) close.current();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    box.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
    };
  }, []);

  // then runs a command that leaves the menu.
  const then = (f: () => void) => () => {
    props.onClose();
    f();
  };
  type Item = { label: string; icon: IconName; hint?: string; run?: () => void; pane?: Pane };
  const items: Item[] = [
    { label: "New project", icon: "new", run: props.onNew },
    { label: "Open project", icon: "open", run: props.onOpen },
    { label: "Save", icon: "save", hint: props.saved ? "All changes saved" : "Save now", run: props.onSave },
    { label: "Export…", icon: "export", hint: "Choose a CMS", run: then(props.onExport) },
    ...(props.live ? [{ label: "Live preview", icon: "live" as const, pane: "live" as const }] : []),
    { label: "Find a command", icon: "search", hint: "Ctrl+K", run: then(props.onFind) },
    ...(ws.design ? [{ label: "History", icon: "history" as const, pane: "history" as const }] : []),
    { label: "Project info", icon: "info", pane: "info" },
    { label: "Preferences", icon: "prefs", hint: "Autosave, rulers, start", run: then(props.onPrefs) },
    { label: "Help", icon: "help", pane: "help" },
    { label: "About Studiora", icon: "info", pane: "about" },
  ];

  // Arrow keys move between the commands, as in any menu.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const all = [...(box.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
    const i = all.indexOf(document.activeElement as HTMLElement);
    all[(i + (e.key === "ArrowDown" ? 1 : all.length - 1)) % all.length]?.focus();
    e.preventDefault();
  };

  return (
    <div className="file-menu" ref={box} role="menu" aria-label="File" onKeyDown={onKeyDown}>
      <div className="file-menu-body">
        <div className="file-menu-items">
          {items.map((it) => (
            <button
              key={it.label}
              role="menuitem"
              aria-haspopup={it.pane ? "true" : undefined}
              aria-expanded={it.pane ? pane === it.pane : undefined}
              onMouseEnter={() => it.pane && setPane(it.pane)}
              onFocus={() => it.pane && setPane(it.pane)}
              onClick={() => (it.pane ? setPane(it.pane) : it.run?.())}
            >
              <Icon name={it.icon} size={32} />
              <span className="grow">
                {it.label}
                {it.hint && <small>{it.hint}</small>}
              </span>
              {it.pane && (
                <span className="file-menu-more" aria-hidden="true">
                  ▸
                </span>
              )}
            </button>
          ))}
        </div>
        <section className="file-menu-pane" aria-label={paneTitle[pane]}>
          <h3>{paneTitle[pane]}</h3>
          {pane === "recent" &&
            (recent === null ? (
              <p className="muted">Loading…</p>
            ) : recent.length === 0 ? (
              <p className="muted">No other recent projects. Open project finds one on disk.</p>
            ) : (
              <ul className="file-menu-recent">
                {recent.slice(0, 10).map((r) => (
                  <li key={r.dir}>
                    <button role="menuitem" title={r.dir} onClick={then(() => props.onOpenRecent(r.dir))}>
                      <Icon name="file" />
                      <span className="grow">
                        {r.name}
                        <small>{r.dir}</small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ))}
          {pane === "live" && props.live && (
            <>
              <p>
                Runs this project on a local {home?.name ?? "CMS"}. Every save updates it, pages included. Leaving Studio stops
                it.
              </p>
              <LiveButtons live={props.live} />
              <p className="muted small">
                Status: {props.live.site?.state ?? "stopped"}
                {props.live.site?.url ? ` · ${props.live.site.url}` : ""}
              </p>
            </>
          )}
          {pane === "history" && (
            <HistoryPane dir={ws.dir} saved={props.saved} onSave={props.onSave} onRestored={then(props.onRestored)} />
          )}
          {pane === "info" && (
            <>
              <dl className="facts">
                <dt>Name</dt>
                <dd>{ws.manifest.name}</dd>
                <dt>Folder</dt>
                <dd>
                  <code>{ws.dir}</code>
                </dd>
                <dt>Kind</dt>
                <dd>{ws.manifest.kind}</dd>
                <dt>Home CMS</dt>
                <dd>{home?.name ?? ws.manifest.target}</dd>
                <dt>Also exports to</dt>
                <dd>
                  {ws.targets
                    ?.filter((t) => !t.home && t.usable)
                    .map((t) => t.name)
                    .join(", ") || "—"}
                </dd>
                <dt>Pages</dt>
                <dd>{props.pages}</dd>
                <dt>Design revision</dt>
                <dd>{props.revision}</dd>
                <dt>Created</dt>
                <dd>{new Date(ws.manifest.createdAt).toLocaleString()}</dd>
              </dl>
              <p className="muted small">
                The design lives in <code>design/site.json</code> in this folder. The canvas, the live site and every export are
                built from it.
              </p>
            </>
          )}
          {pane === "help" && (
            <>
              <dl className="facts keys">
                <dt>Ctrl+K</dt>
                <dd>Find a command</dd>
                <dt>Ctrl+Z, Ctrl+Y</dt>
                <dd>Undo, redo</dd>
                <dt>Ctrl+B, Ctrl+I</dt>
                <dd>Bold, italic, in text being edited</dd>
                <dt>Escape</dt>
                <dd>Close a menu or a dialog</dd>
                <dt>Arrow keys</dt>
                <dd>Move in this menu and in lists</dd>
                <dt>Click a ruler</dt>
                <dd>Add a guide; drag to move it, double-click to remove it</dd>
              </dl>
              <p className="muted small">
                Each ribbon tab is a region of the site: pick the tab, then a command. Click anything on the canvas to edit it in
                the inspector. Every change saves itself and can be undone.
              </p>
            </>
          )}
          {pane === "about" && (
            <>
              <p className="about-brand">
                <img src={brandIcon} alt="Studiora" width={48} height={48} />
                <span>
                  <strong>Studiora</strong> {version}
                  <br />
                  <span className="muted small">Desktop &amp; server CMS builder</span>
                </span>
              </p>
              <p className="muted small">
                One design for every CMS: Studiora keeps the site in <code>design/site.json</code> and builds a theme or a site
                for each CMS from it, saying what each one cannot show.
              </p>
            </>
          )}
        </section>
      </div>
      <footer className="file-menu-foot">
        <button role="menuitem" onClick={props.onBack}>
          <Icon name="close" /> Close project
        </button>
      </footer>
    </div>
  );
}

const paneTitle: Record<Pane, string> = {
  recent: "Recent projects",
  live: "Live preview",
  history: "History",
  info: "Project info",
  help: "Help",
  about: "About Studiora",
};

// HistoryPane keeps named versions of the design (atlas screen 36, backup
// and recovery), in .studiora/history inside the project. Restoring keeps
// the design it replaces as a version first, so a restore can be undone.
// Both work on the saved design, so they wait until every change is saved.
function HistoryPane(props: { dir: string; saved: boolean; onSave: () => void; onRestored: () => void }) {
  type Version = NonNullable<Awaited<ReturnType<typeof Desktop.Versions>>>[number];
  const [versions, setVersions] = useState<Version[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  type Changes = NonNullable<Awaited<ReturnType<typeof Desktop.CompareVersion>>>;
  const [compared, setCompared] = useState<{ name: string; changes: Changes } | null>(null);
  const refresh = () =>
    Desktop.Versions(props.dir)
      .then((v) => setVersions(v ?? []))
      .catch((e) => setError(errorMessage(e)));
  useEffect(() => {
    refresh();
  }, [props.dir]);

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
  const keep = () =>
    run(async () => {
      const name = await askText("Name this version", `Version of ${new Date().toLocaleString()}`, "Keep");
      if (name === null) return;
      await Desktop.SaveVersion(props.dir, name);
      await refresh();
    });
  const restore = (v: Version) =>
    run(async () => {
      if (!(await askConfirm(`Restore “${v.name}”? The current design is kept as a version first.`, { ok: "Restore" }))) return;
      await Desktop.RestoreVersion(props.dir, v.id);
      props.onRestored();
    });
  const remove = (v: Version) =>
    run(async () => {
      if (!(await askConfirm(`Delete the version “${v.name}”?`, { ok: "Delete", danger: true }))) return;
      await Desktop.DeleteVersion(props.dir, v.id);
      await refresh();
    });
  const compare = (v: Version) =>
    run(async () => setCompared({ name: v.name, changes: (await Desktop.CompareVersion(props.dir, v.id)) ?? [] }));
  const wait = props.saved ? undefined : "Wait until every change is saved";

  return (
    <>
      <p className="muted small">Keep the design as it is now, and go back to it later. Versions stay in this project folder.</p>
      {!props.saved && (
        <p className="small">
          Some changes are not saved yet.{" "}
          <button className="link" onClick={props.onSave}>
            Save now
          </button>
        </p>
      )}
      <button className="btn" onClick={keep} disabled={busy || !props.saved} title={wait}>
        <Icon name="save" /> Keep this version…
      </button>
      {error && (
        <p className="banner error small" role="alert">
          {error}
        </p>
      )}
      {versions === null ? (
        <p className="muted small">Loading…</p>
      ) : versions.length === 0 ? (
        <p className="muted small">No versions kept yet.</p>
      ) : (
        <ul className="history-list" aria-label="Versions">
          {versions.map((v) => (
            <li key={v.id}>
              <span>
                <strong>{v.name}</strong>
                <span className="muted small">
                  {" "}
                  {new Date(v.at).toLocaleString()} · revision {v.revision}
                </span>
              </span>
              <button className="btn small" onClick={() => compare(v)} disabled={busy}>
                Compare
              </button>
              <button className="btn small" onClick={() => restore(v)} disabled={busy || !props.saved} title={wait}>
                Restore
              </button>
              <button className="icon-btn" aria-label={`Delete ${v.name}`} onClick={() => remove(v)} disabled={busy}>
                <Icon name="trash" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {compared && (
        <section className="history-compare" aria-label="Changes since this version">
          <h4>
            Since “{compared.name}”{" "}
            <button className="link" onClick={() => setCompared(null)}>
              Close
            </button>
          </h4>
          {compared.changes.length === 0 ? (
            <p className="muted small">Nothing has changed since this version.</p>
          ) : (
            <ul>
              {compared.changes.map((c, i) => (
                <li key={i} className={`change-${c.kind}`}>
                  <span className="change-kind">
                    {c.kind === "added" ? "Added" : c.kind === "removed" ? "Removed" : "Changed"}
                  </span>{" "}
                  {areaNames[c.area] ?? c.area} <strong>{c.name}</strong>
                  {c.note ? <span className="muted"> — {c.note}</span> : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}

const areaNames: Record<string, string> = {
  page: "page",
  part: "part",
  template: "template",
  menu: "menu",
  styles: "site style:",
  site: "",
};

// LiveButtons: start, open and stop the project's live site.
export function LiveButtons(props: { live: Live }) {
  const { site, busy, start, stop, open } = props.live;
  if (site?.state === "running")
    return (
      <span className="live">
        <button onClick={() => open(site.url)}>
          <Icon name="external" /> Open live site
        </button>
        <button onClick={stop} disabled={busy}>
          <Icon name="stop" /> Stop
        </button>
      </span>
    );
  return (
    <span className="live">
      <button onClick={start} disabled={busy} title="Run this project on its CMS locally">
        <Icon name="live" /> {busy ? "Starting live site…" : "Live preview"}
      </button>
    </span>
  );
}

// LiveQuick: the live preview as icon buttons for the quick access
// toolbar, so a running site stays in sight with the File menu closed.
export function LiveQuick(props: { live: Live }) {
  const { site, busy, start, stop, open } = props.live;
  if (site?.state === "running")
    return (
      <>
        <button
          className="icon-button live-on"
          onClick={() => open(site.url)}
          title={`Open live site (${site.url})`}
          aria-label="Open live site"
        >
          <Icon name="external" size={18} />
        </button>
        <button className="icon-button" onClick={stop} disabled={busy} title="Stop the live site" aria-label="Stop live site">
          <Icon name="stop" size={18} />
        </button>
      </>
    );
  return (
    <button
      className="icon-button"
      onClick={start}
      disabled={busy}
      title={busy ? "Starting live site…" : "Live preview: run this project on its CMS locally"}
      aria-label={busy ? "Starting live site…" : "Live preview"}
    >
      <Icon name="live" size={18} />
    </button>
  );
}
