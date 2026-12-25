import { useEffect, useRef, useState } from "react";
import brandLogo from "../assets/studiora-logo.png";
import { useText } from "../i18n/InterfaceLanguage";
import type { Message } from "../i18n/messages";
import { Desktop, errorMessage, type RecentEntry, type Workspace } from "../api";
import { askConfirm, askText } from "../dialogs";
import { Icon, type IconName } from "./icons";
import type { Live } from "./live";
import { version } from "../../package.json";
import { BackArrow } from "./BackArrow";
import "./file-menu.css";

// File replaces the workspace while project-level commands are open. The
// modal keeps editor controls and shortcuts out of the way until Back.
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
  onReadDraft: (id: string, interrupted?: boolean) => void;
  // initialPane opens the menu on a pane other than Recent (the "?" button opens Help).
  initialPane?: Pane;
}) {
  const { dateTime, number, text } = useText();
  const [pane, setPane] = useState<Pane>(props.initialPane ?? "recent");
  const [recent, setRecent] = useState<RecentEntry[] | null>(null);
  const box = useRef<HTMLDialogElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const { ws } = props;
  const home = ws.targets?.find((t) => t.home);
  const close = useRef(props.onClose);
  close.current = props.onClose;

  useEffect(() => {
    Desktop.Recent()
      .then((r) => setRecent((r ?? []).filter((e) => e.dir !== ws.dir)))
      .catch(() => setRecent([]));
  }, [ws.dir]);

  useEffect(() => {
    const dialog = box.current;
    if (!dialog) return;
    const opener = document.activeElement;
    dialog.showModal();
    back.current?.focus();
    return () => {
      dialog.close();
      if (document.activeElement === document.body && opener instanceof HTMLElement && opener.isConnected) {
        opener.focus();
      }
    };
  }, []);

  // then runs a command that leaves the menu.
  const then = (f: () => void) => () => {
    props.onClose();
    f();
  };
  type Item = { label: string; icon: IconName; hint?: string; run?: () => void; pane?: Pane };
  const items: Item[] = [
    { label: text("studio.home"), icon: "file", pane: "recent" },
    { label: text("project.new"), icon: "new", run: props.onNew },
    { label: text("file.openProject"), icon: "open", run: props.onOpen },
    { label: text("file.save"), icon: "save", hint: text(props.saved ? "file.saved" : "file.saveNow"), run: props.onSave },
    { label: text("file.export"), icon: "export", hint: text("file.chooseCMS"), run: then(props.onExport) },
    ...(props.live ? [{ label: text("wizard.live"), icon: "live" as const, pane: "live" as const }] : []),
    { label: text("ribbon.find"), icon: "search", hint: "Ctrl+K", run: then(props.onFind) },
    ...(ws.design ? [{ label: text("file.history"), icon: "history" as const, pane: "history" as const }] : []),
    { label: text("file.info"), icon: "info", pane: "info" },
    { label: text("prefs.title"), icon: "prefs", hint: text("file.prefsHint"), run: then(props.onPrefs) },
    { label: text("common.help"), icon: "help", pane: "help" },
    { label: text("file.about"), icon: "info", pane: "about" },
  ];

  // Arrow keys navigate the rail without changing the active pane. The
  // detail surface uses ordinary Tab order for forms and recent projects.
  const onKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    const keys = ["ArrowDown", "ArrowUp", "Home", "End"];
    if (!keys.includes(e.key)) return;
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>("[role=menuitem]:not(:disabled)")];
    const i = all.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    const next = e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 :
      (i + (e.key === "ArrowDown" ? 1 : all.length - 1)) % all.length;
    all[next]?.focus();
    e.preventDefault();
  };

  return (
    <dialog
      className="file-menu file-backstage"
      ref={box}
      aria-label={text("ribbon.file")}
      onCancel={(event) => {
        event.preventDefault();
        close.current();
      }}
    >
      <div className="file-menu-body">
        <div className="file-backstage-sidebar">
          <div className="file-backstage-top">
            <button ref={back} type="button" className="file-backstage-back" aria-label={text("common.back")} title={text("common.back")} onClick={() => close.current()}>
              <BackArrow size={21} />
            </button>
          </div>
          <nav className="file-menu-items" role="menu" aria-label={text("ribbon.file")} onKeyDown={onKeyDown}>
            {items.map((it) => (
              <button
                key={it.label}
                type="button"
                role="menuitem"
                className="file-entry"
                aria-controls={it.pane ? "file-backstage-pane" : undefined}
                aria-current={it.pane && pane === it.pane ? "page" : undefined}
                onClick={() => (it.pane ? setPane(it.pane) : it.run?.())}
              >
                <Icon name={it.icon} size={18} />
                <span className="grow">
                  {it.label}
                  {it.hint && <small>{it.hint}</small>}
                </span>
              </button>
            ))}
          </nav>
          <div className="file-menu-foot">
            <button type="button" className="file-entry" onClick={props.onBack}>
              <Icon name="close" size={18} /> {text("file.closeProject")}
            </button>
          </div>
        </div>
        <section className="file-menu-pane" id="file-backstage-pane" key={pane} aria-label={text(paneTitle[pane])}>
          <header className="file-backstage-heading">
            <p>{ws.manifest.name}</p>
            <h2>{text(pane === "recent" ? "studio.home" : paneTitle[pane])}</h2>
          </header>
          {pane === "recent" && (
            <>
              <div className="file-backstage-launch">
                <button type="button" onClick={props.onNew}><Icon name="new" size={27} />{text("project.new")}</button>
                <button type="button" onClick={props.onOpen}><Icon name="open" size={27} />{text("file.openProject")}</button>
              </div>
              <h3>{text("file.recentProjects")}</h3>
            </>
          )}
          {pane === "recent" &&
            (recent === null ? (
              <p className="muted">{text("project.loading")}</p>
            ) : recent.length === 0 ? (
              <p className="muted">{text("file.noRecent")}</p>
            ) : (
              <ul className="file-menu-recent">
                {recent.slice(0, 10).map((r) => (
                  <li key={r.dir}>
                    <button className="file-entry" title={r.dir} onClick={then(() => props.onOpenRecent(r.dir))}>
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
              <LiveButtons live={props.live} cms={home?.name ?? "CMS"} />
              <p className="muted small">
                {text("live.status", { state: liveState(props.live.site?.state, text) })}
                {props.live.site?.url ? ` · ${props.live.site.url}` : ""}
              </p>
            </>
          )}
          {pane === "history" && (
            <HistoryPane dir={ws.dir} saved={props.saved} onSave={props.onSave} onRestored={then(props.onRestored)} onReadDraft={(id, interrupted) => then(() => props.onReadDraft(id, interrupted))()} />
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
    </dialog>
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
function HistoryPane(props: { dir: string; saved: boolean; onSave: () => void; onRestored: () => void; onReadDraft: (id: string, interrupted?: boolean) => void }) {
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
              {v.draft ? (
                <button className="btn small" onClick={() => props.onReadDraft(v.id, v.interrupted)} disabled={busy || !props.saved} title={wait}>
                  {text("history.editDraft")}
                </button>
              ) : (
                <button className="btn small" onClick={() => restore(v)} disabled={busy || !props.saved} title={wait}>
                  {text("history.restore")}
                </button>
              )}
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

const phaseMessage = {
  checking: "live.checking",
  starting: "live.starting",
  stopping: "live.stopping",
  opening: "live.opening",
} as const;

export function LiveButtons({ live, cms, quick = false }: { live: Live; cms: string; quick?: boolean }) {
  const { text } = useText();
  const { site, phase, start, cancel, stop, open } = live;
  const running = site?.state === "running";
  const starting = site?.state === "starting";
  const icon = (name: IconName, label: string) => (
    <><Icon name={name} size={quick ? 18 : undefined} />{!quick && <> {label}</>}</>
  );
  const buttonClass = quick ? "icon-button" : undefined;
  const feedback = phase
    ? text(phaseMessage[phase])
    : starting
      ? text("live.starting")
      : site?.refreshing
        ? text("live.refreshing")
        : site?.refreshError
          ? text("live.refreshFailed")
          : "";

  return (
    <span className="live">
      {running && (
        <button
          className={quick ? "icon-button live-on" : undefined}
          onClick={() => open(site.url)}
          disabled={!!phase}
          title={text("live.openAt", { url: site.url })}
          aria-label={text("live.open")}
        >
          {icon("external", text("live.open"))}
        </button>
      )}
      {running && site.adminUrl && (
        <button
          className={quick ? "icon-button live-on" : undefined}
          onClick={() => open(site.adminUrl!)}
          disabled={!!phase}
          title={text("live.dashboardTitle", { cms })}
          aria-label={text("live.dashboard", { cms })}
        >
          {icon("dashboard", text("live.dashboard", { cms }))}
        </button>
      )}
      {running || starting ? (
        <button className={buttonClass} onClick={stop} disabled={!!phase} title={text("live.stopTitle")} aria-label={text("live.stopLabel")}>
          {icon("stop", text("live.stop"))}
        </button>
      ) : (
        <button className={buttonClass} onClick={start} disabled={!!phase} title={text(quick ? "live.previewTitle" : "live.runTitle")} aria-label={text("wizard.live")}>
          {icon("live", text("wizard.live"))}
        </button>
      )}
      <span className="muted small" role="status" title={site?.refreshError}>{feedback}</span>
      {phase === "checking" && (
        <button className={buttonClass} onClick={cancel} title={text("live.cancelCheck")} aria-label={text("live.cancelCheck")}>
          {icon("stop", text("live.cancelCheck"))}
        </button>
      )}
    </span>
  );
}

// Keep the live controls visible when the File menu is closed.
export function LiveQuick({ live, cms }: { live: Live; cms: string }) {
  return <LiveButtons live={live} cms={cms} quick />;
}
