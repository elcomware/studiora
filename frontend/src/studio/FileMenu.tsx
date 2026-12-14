import { useEffect, useRef, useState } from "react";
import brandLogo from "../assets/studiora-logo.png";
import { useText } from "../i18n/InterfaceLanguage";
import type { Message } from "../i18n/messages";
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
  const { dateTime, number, text } = useText();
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
    { label: text("project.new"), icon: "new", run: props.onNew },
    { label: text("file.openProject"), icon: "open", run: props.onOpen },
    { label: text("file.save"), icon: "save", hint: text(props.saved ? "file.saved" : "file.saveNow"), run: props.onSave },
    { label: text("export.title"), icon: "export", hint: text("file.chooseCMS"), run: then(props.onExport) },
    ...(props.live ? [{ label: text("wizard.live"), icon: "live" as const, pane: "live" as const }] : []),
    { label: text("ribbon.find"), icon: "search", hint: "Ctrl+K", run: then(props.onFind) },
    ...(ws.design ? [{ label: text("file.history"), icon: "history" as const, pane: "history" as const }] : []),
    { label: text("file.info"), icon: "info", pane: "info" },
    { label: text("prefs.title"), icon: "prefs", hint: text("file.prefsHint"), run: then(props.onPrefs) },
    { label: text("common.help"), icon: "help", pane: "help" },
    { label: text("file.about"), icon: "info", pane: "about" },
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
    <div className="file-menu" ref={box} role="menu" aria-label={text("ribbon.file")} onKeyDown={onKeyDown}>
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
        <section className="file-menu-pane" aria-label={text(paneTitle[pane])}>
          <h3>{text(paneTitle[pane])}</h3>
          {pane === "recent" &&
            (recent === null ? (
              <p className="muted">{text("project.loading")}</p>
            ) : recent.length === 0 ? (
              <p className="muted">{text("file.noRecent")}</p>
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
              <p>{text("live.runs", { cms: home?.name ?? "CMS" })}</p>
              <LiveButtons live={props.live} />
              <p className="muted small">
                {text("live.status", { state: liveState(props.live.site?.state, text) })}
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
                <dt>{text("file.name")}</dt>
                <dd>{ws.manifest.name}</dd>
                <dt>{text("export.folder")}</dt>
                <dd>
                  <code>{ws.dir}</code>
                </dd>
                <dt>{text("file.kind")}</dt>
                <dd>{ws.manifest.kind ? text(`project.kind.${ws.manifest.kind}`) : "—"}</dd>
                <dt>{text("project.homeCMS")}</dt>
                <dd>{home?.name ?? ws.manifest.target}</dd>
                <dt>{text("project.otherCMS")}</dt>
                <dd>
                  {ws.targets
                    ?.filter((t) => !t.home && t.usable)
                    .map((t) => t.name)
                    .join(", ") || "—"}
                </dd>
                <dt>{text("file.pages")}</dt>
                <dd>{number.format(props.pages)}</dd>
                <dt>{text("file.designRevision")}</dt>
                <dd>{number.format(props.revision)}</dd>
                <dt>{text("file.created")}</dt>
                <dd>{dateTime.format(new Date(ws.manifest.createdAt))}</dd>
              </dl>
              <p className="muted small">{text("file.designLives", { path: "design/site.json" })}</p>
            </>
          )}
          {pane === "help" && (
            <>
              <dl className="facts keys">
                <dt>Ctrl+K</dt>
                <dd>{text("ribbon.find")}</dd>
                <dt>Ctrl+Z, Ctrl+Y</dt>
                <dd>{text("help.undo")}</dd>
                <dt>Ctrl+B, Ctrl+I</dt>
                <dd>{text("help.boldItalic")}</dd>
                <dt>Escape</dt>
                <dd>{text("help.escape")}</dd>
                <dt>{text("help.arrows")}</dt>
                <dd>{text("help.arrowsUse")}</dd>
                <dt>{text("help.ruler")}</dt>
                <dd>{text("help.rulerUse")}</dd>
              </dl>
              <p className="muted small">{text("help.intro")}</p>
            </>
          )}
          {pane === "about" && (
            <>
              <p className="about-brand">
                <img src={brandLogo} alt="Studiora" height={28} />
                <span>
                  <strong>Studiora</strong> {version}
                  <br />
                  <span className="muted small">{text("file.aboutProduct")}</span>
                </span>
              </p>
              <p className="muted small">{text("file.aboutIntro", { path: "design/site.json" })}</p>
            </>
          )}
        </section>
      </div>
      <footer className="file-menu-foot">
        <button role="menuitem" onClick={props.onBack}>
          <Icon name="close" /> {text("file.closeProject")}
        </button>
      </footer>
    </div>
  );
}

const paneTitle: Record<Pane, Message> = {
  recent: "file.recentProjects",
  live: "wizard.live",
  history: "file.history",
  info: "file.info",
  help: "common.help",
  about: "file.about",
};

function liveState(state: string | undefined, text: ReturnType<typeof useText>["text"]) {
  return state === "starting"
    ? text("live.startingState")
    : state === "running"
      ? text("live.running")
      : state === "failed"
        ? text("live.failed")
        : text("live.stopped");
}

// HistoryPane keeps named versions of the design (atlas screen 36, backup
// and recovery), in .studiora/history inside the project. Restoring keeps
// the design it replaces as a version first, so a restore can be undone.
// Both work on the saved design, so they wait until every change is saved.
function HistoryPane(props: { dir: string; saved: boolean; onSave: () => void; onRestored: () => void }) {
  const { dateTime, number, text } = useText();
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
      const name = await askText(
        text("history.name"),
        text("history.versionOf", { date: dateTime.format(new Date()) }),
        text("history.keep"),
      );
      if (name === null) return;
      await Desktop.SaveVersion(props.dir, name);
      await refresh();
    });
  const restore = (v: Version) =>
    run(async () => {
      if (!(await askConfirm(text("history.restorePrompt", { name: v.name }), { ok: text("history.restore") }))) return;
      await Desktop.RestoreVersion(props.dir, v.id);
      props.onRestored();
    });
  const remove = (v: Version) =>
    run(async () => {
      if (!(await askConfirm(text("history.deletePrompt", { name: v.name }), { ok: text("history.delete"), danger: true })))
        return;
      await Desktop.DeleteVersion(props.dir, v.id);
      await refresh();
    });
  const compare = (v: Version) =>
    run(async () => setCompared({ name: v.name, changes: (await Desktop.CompareVersion(props.dir, v.id)) ?? [] }));
  const wait = props.saved ? undefined : text("history.waitSave");

  return (
    <>
      <p className="muted small">{text("history.intro")}</p>
      {!props.saved && (
        <p className="small">
          {text("history.notSaved")}{" "}
          <button className="link" onClick={props.onSave}>
            {text("file.saveNow")}
          </button>
        </p>
      )}
      <button className="btn" onClick={keep} disabled={busy || !props.saved} title={wait}>
        <Icon name="save" /> {text("history.keepVersion")}
      </button>
      {error && (
        <p className="banner error small" role="alert">
          {error}
        </p>
      )}
      {versions === null ? (
        <p className="muted small">{text("project.loading")}</p>
      ) : versions.length === 0 ? (
        <p className="muted small">{text("history.noVersions")}</p>
      ) : (
        <ul className="history-list" aria-label={text("history.versions")}>
          {versions.map((v) => (
            <li key={v.id}>
              <span>
                <strong>{v.name}</strong>
                <span className="muted small">
                  {" "}
                  {text("history.versionLabel", { date: dateTime.format(new Date(v.at)), revision: number.format(v.revision) })}
                </span>
              </span>
              <button className="btn small" onClick={() => compare(v)} disabled={busy}>
                {text("history.compare")}
              </button>
              <button className="btn small" onClick={() => restore(v)} disabled={busy || !props.saved} title={wait}>
                {text("history.restore")}
              </button>
              <button
                className="icon-btn"
                aria-label={text("history.deleteNamed", { name: v.name })}
                onClick={() => remove(v)}
                disabled={busy}
              >
                <Icon name="trash" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {compared && (
        <section className="history-compare" aria-label={text("history.changes")}>
          <h4>
            {text("history.since", { name: compared.name })}{" "}
            <button className="link" onClick={() => setCompared(null)}>
              {text("common.close")}
            </button>
          </h4>
          {compared.changes.length === 0 ? (
            <p className="muted small">{text("history.noChanges")}</p>
          ) : (
            <ul>
              {compared.changes.map((c, i) => (
                <li key={i} className={`change-${c.kind}`}>
                  <span className="change-kind">
                    {text(c.kind === "added" ? "history.added" : c.kind === "removed" ? "history.removed" : "history.changed")}
                  </span>{" "}
                  {areaNames[c.area] ? text(areaNames[c.area]!) : c.area === "site" ? "" : c.area} <strong>{c.name}</strong>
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

const areaNames: Partial<Record<string, Message>> = {
  page: "history.area.page",
  part: "history.area.part",
  template: "history.area.template",
  menu: "history.area.menu",
  styles: "history.area.styles",
};

// LiveButtons: start, open and stop the project's live site.
export function LiveButtons(props: { live: Live }) {
  const { text } = useText();
  const { site, busy, start, stop, open } = props.live;
  if (site?.state === "running")
    return (
      <span className="live">
        <button onClick={() => open(site.url)}>
          <Icon name="external" /> {text("live.open")}
        </button>
        <button onClick={stop} disabled={busy}>
          <Icon name="stop" /> {text("live.stop")}
        </button>
      </span>
    );
  return (
    <span className="live">
      <button onClick={start} disabled={busy} title={text("live.runTitle")}>
        <Icon name="live" /> {text(busy ? "live.starting" : "wizard.live")}
      </button>
    </span>
  );
}

// LiveQuick: the live preview as icon buttons for the quick access
// toolbar, so a running site stays in sight with the File menu closed.
export function LiveQuick(props: { live: Live }) {
  const { text } = useText();
  const { site, busy, start, stop, open } = props.live;
  if (site?.state === "running")
    return (
      <>
        <button
          className="icon-button live-on"
          onClick={() => open(site.url)}
          title={text("live.openAt", { url: site.url })}
          aria-label={text("live.open")}
        >
          <Icon name="external" size={18} />
        </button>
        <button
          className="icon-button"
          onClick={stop}
          disabled={busy}
          title={text("live.stopTitle")}
          aria-label={text("live.stopLabel")}
        >
          <Icon name="stop" size={18} />
        </button>
      </>
    );
  return (
    <button
      className="icon-button"
      onClick={start}
      disabled={busy}
      title={text(busy ? "live.starting" : "live.previewTitle")}
      aria-label={text(busy ? "live.starting" : "wizard.live")}
    >
      <Icon name="live" size={18} />
    </button>
  );
}
