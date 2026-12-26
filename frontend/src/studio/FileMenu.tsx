import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ModalWindowBar } from "../WindowBar";
import brandLogo from "../assets/studiora-logo.png";
import { useText } from "../i18n/InterfaceLanguage";
import type { Message } from "../i18n/messages";
import { Desktop, type RecentEntry, type Workspace } from "../api";
import { CmsLogo } from "./CmsLogo";
import { Icon, type IconName } from "./icons";
import type { Live } from "./live";
import { version } from "../../package.json";
import { ProjectCover } from "../screens/ProjectCover";
import { BackArrow } from "./BackArrow";
import { exportScope } from "./exportTargets";
import "./file-menu.css";

const FileHistory = lazy(() => import("./FileHistory"));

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
  /** What add-ons offer for this project, and what they would. */
  offers: { label: string; locked?: boolean; run: () => void }[];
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
  const summary = [
    ws.manifest.kind && text(`project.kind.${ws.manifest.kind}`),
    home?.name ?? ws.manifest.target,
    text(props.pages === 1 ? "file.onePage" : "file.pageCount", { count: number.format(props.pages) }),
  ].filter(Boolean).join(" · ");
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
  type Item = { label: string; icon: IconName; hint?: string; keys?: string; locked?: boolean; run?: () => void; pane?: Pane };
  // What to work on, what to do with it, and the app itself.
  const groups: Item[][] = [
    [
      { label: text("studio.home"), icon: "home", pane: "recent" },
      { label: text("project.new"), icon: "new", run: props.onNew },
      { label: text("file.openProject"), icon: "open", run: props.onOpen },
    ],
    [
      { label: text("file.save"), icon: "save", hint: text(props.saved ? "file.saved" : "file.saveNow"), run: props.onSave },
      { label: text("file.export"), icon: "export", run: then(props.onExport) },
      // A note about something locked stands beside it, so the menu stays.
      ...props.offers.map(({ label, locked, run }) => ({ label, locked, icon: "tag" as const, run: locked ? run : then(run) })),
      ...(props.live ? [{ label: text("wizard.live"), icon: "live" as const, pane: "live" as const }] : []),
      ...(ws.design ? [{ label: text("file.history"), icon: "history" as const, pane: "history" as const }] : []),
      { label: text("file.info"), icon: "page", pane: "info" },
    ],
    [
      { label: text("ribbon.find"), icon: "search", keys: "Ctrl+K", run: then(props.onFind) },
      { label: text("prefs.title"), icon: "prefs", run: then(props.onPrefs) },
      { label: text("common.help"), icon: "help", pane: "help" },
      { label: text("file.about"), icon: "info", pane: "about" },
    ],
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
      <ModalWindowBar />
      <div className="file-menu-body">
        <div className="file-backstage-sidebar">
          <button ref={back} type="button" className="file-backstage-back" onClick={() => close.current()}>
            <BackArrow size={22} /> {text("common.back")}
          </button>
          <nav className="file-menu-items" role="menu" aria-label={text("ribbon.file")} onKeyDown={onKeyDown}>
            {groups.map((items, index) => (
              <div key={index} role="group">
                {items.map((it) => (
                  <button
                    key={it.label}
                    type="button"
                    role="menuitem"
                    className="file-entry"
                    aria-controls={it.pane ? "file-backstage-pane" : undefined}
                    aria-haspopup={it.locked ? "dialog" : undefined}
                    aria-current={it.pane && pane === it.pane ? "page" : undefined}
                    onClick={() => (it.pane ? setPane(it.pane) : it.run?.())}
                  >
                    <Icon name={it.icon} size={18} />
                    <span>
                      {it.label}
                      {it.hint && <small>{it.hint}</small>}
                    </span>
                    {it.locked && <Icon name="lock" size={14} />}
                    {it.keys && <kbd>{it.keys}</kbd>}
                  </button>
                ))}
              </div>
            ))}
          </nav>
          <button type="button" className="file-entry file-backstage-leave" onClick={props.onBack}>
            <Icon name="close" size={18} /> <span>{text("file.closeProject")}</span>
          </button>
        </div>
        <section className={`file-menu-pane file-pane-${pane}`} id="file-backstage-pane" key={pane} aria-label={text(paneTitle[pane])}>
          {pane === "recent" ? (
            <header className="file-hero">
              <div>
                <p className="file-hero-kicker">{text("file.thisProject")}</p>
                <h2>{ws.manifest.name}</h2>
                <p>{summary}</p>
                <p className="file-hero-saved" data-saved={props.saved || undefined}>{text(props.saved ? "file.saved" : "history.notSaved")}</p>
                <div className="file-hero-actions">
                  <button type="button" className="file-hero-main" onClick={() => close.current()}>{text("file.continue")}</button>
                  <button type="button" onClick={then(props.onExport)}>{text("file.export")}</button>
                </div>
              </div>
              {ws.design && <div className="file-window"><ProjectCover dir={ws.dir} /></div>}
            </header>
          ) : (
            <header className="file-backstage-heading">
              <p>{ws.manifest.name}</p>
              <h2>{text(paneTitle[pane])}</h2>
              {paneIntro[pane] && <p>{text(paneIntro[pane]!, { cms: home?.name ?? "CMS" })}</p>}
            </header>
          )}
          {pane === "recent" && (
            <div className="file-recent">
              <div className="file-recent-heading">
                <h3>{text("file.recentProjects")}</h3>
                <button type="button" onClick={props.onOpen}><Icon name="open" size={17} />{text("file.openProject")}</button>
                <button type="button" onClick={props.onNew}><Icon name="new" size={17} />{text("project.new")}</button>
              </div>
              {recent === null ? (
                <p className="muted">{text("project.loading")}</p>
              ) : recent.length === 0 ? (
                <p className="file-empty">{text("file.noRecent")}</p>
              ) : (
                <ul className="file-recent-cards">
                  {recent.slice(0, 10).map((r) => (
                    <li key={r.dir}>
                      <button type="button" title={r.dir} onClick={then(() => props.onOpenRecent(r.dir))}>
                        <ProjectCover dir={r.dir} />
                        <strong>{r.name}</strong>
                        <small>{r.dir}</small>
                        {Number.isFinite(Date.parse(r.openedAt)) &&
                          <time dateTime={r.openedAt}>{text("file.opened", { date: dateTime.format(new Date(r.openedAt)) })}</time>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {pane === "live" && props.live && (
            <div className="file-columns">
              <div className="file-card file-live" data-state={props.live.site?.state ?? "stopped"}>
                <h3>{text("live.status", { state: liveState(props.live.site?.state, text) })}</h3>
                {props.live.site?.url && <p><code>{props.live.site.url}</code></p>}
                <LiveButtons live={props.live} cms={home?.name ?? "CMS"} />
                <ul>
                  <li>{text("live.factSaves")}</li>
                  <li>{text("live.factFirst")}</li>
                  <li>{text("live.factStops")}</li>
                </ul>
              </div>
              <div className="file-window"><ProjectCover dir={ws.dir} /></div>
            </div>
          )}
          {pane === "history" && (
            <Suspense fallback={<p className="muted">{text("project.loading")}</p>}>
              <FileHistory dir={ws.dir} saved={props.saved} revision={props.revision} onSave={props.onSave} onRestored={then(props.onRestored)}
                onReadDraft={(id, interrupted) => then(() => props.onReadDraft(id, interrupted))()} />
            </Suspense>
          )}
          {pane === "info" && (
            <div className="file-columns">
              <div className="file-card">
                <h3>{text("file.about.project")}</h3>
                <dl>
                  <dt>{text("file.name")}</dt>
                  <dd>{ws.manifest.name}</dd>
                  <dt>{text("file.kind")}</dt>
                  <dd>{ws.manifest.kind ? text(`project.kind.${ws.manifest.kind}`) : "—"}</dd>
                  <dt>{text("file.pages")}</dt>
                  <dd>{number.format(props.pages)}</dd>
                  <dt>{text("file.created")}</dt>
                  <dd>{dateTime.format(new Date(ws.manifest.createdAt))}</dd>
                  <dt>{text("file.designRevision")}</dt>
                  <dd>{number.format(props.revision)}</dd>
                  <dt>{text("export.folder")}</dt>
                  <dd><code>{ws.dir}</code></dd>
                </dl>
                <p className="muted">{text("file.designLives", { path: "design/site.json" })}</p>
              </div>
              <div className="file-card">
                <h3>{text("file.goesTo")}</h3>
                <ul className="file-targets">
                  {ws.targets?.map((target) => (
                    <li key={target.id} data-usable={target.usable || undefined}>
                      <CmsLogo id={target.id} size={26} />
                      <strong>{target.name}</strong>
                      {target.home && <span className="file-badge">{text("project.homeCMS")}</span>}
                      <small>{exportScope(target, ws.manifest.kind, text)}</small>
                    </li>
                  ))}
                </ul>
                <button type="button" onClick={then(props.onExport)}><Icon name="export" size={17} />{text("file.export")}</button>
              </div>
            </div>
          )}
          {pane === "help" && (
            <div className="file-columns file-keys">
              {shortcuts.map(({ title, keys }) => (
                <div className="file-card" key={title}>
                  <h3>{text(title)}</h3>
                  <dl>
                    {keys.map(([key, use]) => (
                      <div key={use}>
                        <dt>{Array.isArray(key) ? key.map((k) => <kbd key={k}>{k}</kbd>) : text(key)}</dt>
                        <dd>{text(use)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          )}
          {pane === "about" && (
            <div className="file-card file-about">
              <img src={brandLogo} alt="Studiora" height={40} />
              <p><strong>Studiora</strong> {version}<br />{text("file.aboutProduct")}</p>
              <p className="muted">{text("file.aboutIntro", { path: "design/site.json" })}</p>
            </div>
          )}
        </section>
      </div>
    </dialog>
  );
}

const shortcuts: { title: Message; keys: [string[] | Message, Message][] }[] = [
  { title: "help.groupApp", keys: [
    [["Ctrl+K"], "ribbon.find"],
    [["Ctrl+S"], "file.save"],
    [["Ctrl+Z", "Ctrl+Y"], "help.undo"],
    [["F6"], "help.nextArea"],
    [["Ctrl+F1"], "help.ribbon"],
    [["Escape"], "help.escape"],
    ["help.arrows", "help.arrowsUse"],
  ] },
  { title: "help.groupCanvas", keys: [
    [["Enter", "F2"], "help.editText"],
    [["Ctrl+B", "Ctrl+I"], "help.boldItalic"],
    [["Ctrl+C", "Ctrl+V"], "help.copyPaste"],
    [["Ctrl+G", "Ctrl+Shift+G"], "help.group"],
    [["Delete"], "help.delete"],
    [["Ctrl+'"], "help.guides"],
    ["help.ruler", "help.rulerUse"],
  ] },
];

const paneIntro: Partial<Record<Pane, Message>> = {
  live: "live.intro",
  history: "history.intro",
  help: "help.intro",
};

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
