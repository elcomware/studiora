import { useEffect, useRef, useState } from "react";
import { Desktop, type RecentEntry, type Workspace } from "../api";
import { Icon, type IconName } from "./icons";
import type { Live } from "./live";
import { version } from "../../package.json";

// FileMenu: the File tab's drop-down, for what concerns the project as a
// whole rather than the design. Commands on the left with large icons; the
// right pane shows recent projects, or the detail of the item pointed at
// (the atlas File menu, screen 18).

type Pane = "recent" | "live" | "info" | "help" | "about";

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
}) {
  const [pane, setPane] = useState<Pane>("recent");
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
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    const onDown = (e: MouseEvent) => {
      const t = e.target as Element;
      if (!box.current?.contains(t) && !t.closest?.(".ribbon-file")) close.current();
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
              <p>
                <strong>Studiora</strong> {version}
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
  info: "Project info",
  help: "Help",
  about: "About Studiora",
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
