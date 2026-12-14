import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import brandMark from "../assets/studiora-mark.png";
import { askConfirm, askText } from "../dialogs";
import { getPrefs, usePrefs } from "../prefs";
import { copyNode, readClipboard } from "./clipboard";
import { PrefsDialog } from "../PrefsDialog";
import { LibraryDialog } from "./LibraryDialog";
import { Desktop, errorMessage, fromDoc, toDoc, type Issue, type Workspace } from "../api";
import { shell } from "../shell";
import { AssetsContext, ShareImageField, useAssets } from "./assets";
import { FileMenu, LiveButtons, LiveQuick, type Pane } from "./FileMenu";
import { Canvas, type Guides } from "./Canvas";
import {
  addPage,
  getNode,
  insertNear,
  issuesAt,
  postPreviewPath,
  postTemplate,
  previewPath,
  removePage,
  spec,
  updatePage,
  type Doc,
  type DNode,
  type PageSEO,
  type PostView,
} from "./doc";
import { ExportDialog } from "./ExportDialog";
import { Icon, type IconName } from "./icons";
import { NodeInspector } from "./Inspector";
import { useLive } from "./live";
import { Ribbon } from "./Ribbon";
import { SitePanel } from "./panels";
import { studioTabs, type Panel } from "./tabs";

// Studio is laid out like a desktop site builder (docs/STUDIO-RIBBON.md):
// a ribbon of site-region tabs over an outline (pages, templates, parts),
// the canvas with device tabs, and an inspector for the selection. Edits
// are local and autosaved; the canvas shows the last saved design, so what
// you see is what every target compiles.

type SaveState = "saved" | "dirty" | "saving" | "invalid" | "conflict" | "error";

// LeaveGuard resolves true when Studio may close: pending edits are saved,
// or the user agreed to leave changes that cannot be saved.
export type LeaveGuard = () => Promise<boolean>;
export type StudioNav = "new" | "open" | { dir: string };
type StudioProps = {
  dir: string;
  onBack: () => void;
  // onNavigate leaves Studio for the new-project wizard or another project.
  onNavigate: (to: StudioNav) => void;
  guard: { current: LeaveGuard | null };
};

const unsavedReason: Partial<Record<SaveState, string>> = {
  invalid: "the design has problems to fix",
  conflict: "the design changed elsewhere",
  error: "the last save failed",
};
const HISTORY = 50;
// Canvas widths: each sits inside one style range (phone below 600px,
// tablet from 600px, desktop from 1024px), scaled to fit the stage.
const devices: { label: string; width: number; icon: IconName }[] = [
  { label: "Desktop", width: 1280, icon: "desktop" },
  { label: "Tablet", width: 820, icon: "tablet" },
  { label: "Mobile", width: 390, icon: "phone" },
];

export function Studio(props: StudioProps) {
  const [ws, setWs] = useState<Workspace | null>(null);
  const [doc, setDocState] = useState<Doc | null>(null);
  const [past, setPast] = useState<Doc[]>([]);
  const [future, setFuture] = useState<Doc[]>([]);
  const [status, setStatus] = useState<SaveState>("saved");
  const [issues, setIssues] = useState<Issue[]>([]);
  const [message, setMessage] = useState("");
  const [pageId, setPageId] = useState("");
  const [selected, setSelectedState] = useState("");
  // postView shows a post template on the canvas with sample posts (S7).
  const [postView, setPostViewState] = useState<PostView>("");
  useEffect(() => setPostViewState(""), [pageId]);
  const [panel, setPanel] = useState<Panel>("");
  const [device, setDevice] = useState(1280);
  // Side panels fold away so the canvas can take the whole width, as in
  // the reference. Whatever needs the inspector opens it again.
  const [showPages, setShowPages] = useState(true);
  const [showInspector, setShowInspector] = useState(true);
  const [pageFilter, setPageFilter] = useState("");
  // Rulers and guides: switched on and off from the bottom bar, kept per
  // project on this computer (they are a working aid, not part of the design).
  const viewKey = `studiora.view.${props.dir}`;
  const [view, setView] = useState<{ rulers: boolean; guidesOn: boolean; guides: Guides }>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(viewKey) ?? "");
      if (v && Array.isArray(v.guides?.x) && Array.isArray(v.guides?.y)) return v;
    } catch {
      /* first visit */
    }
    const p = getPrefs();
    return { rulers: p.rulers, guidesOn: p.guides, guides: { x: [], y: [] } };
  });
  useEffect(() => {
    localStorage.setItem(viewKey, JSON.stringify(view));
  }, [viewKey, view]);
  const [tab, setTab] = useState("general");
  const [fileOpen, setFileOpen] = useState(false);
  const [filePane, setFilePane] = useState<Pane>("recent");
  const [palette, setPalette] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  // Preview right to left (R24): the canvas only, never the design.
  const [rtlPreview, setRtlPreview] = useState(false);
  // The copied element (R23); another window or project may change it.
  const [clip, setClip] = useState(readClipboard);
  useEffect(() => {
    const onStorage = (e: StorageEvent) => e.key === "studiora.clipboard" && setClip(readClipboard());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const prefs = usePrefs();
  // urgent makes the next save start at once (File › Save).
  const urgent = useRef(false);
  const [saveTick, setSaveTick] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [liveError, setLiveError] = useState("");
  const [browser, setBrowser] = useState<boolean | null>(null);
  const docRef = useRef<Doc | null>(null);
  const inFlight = useRef(false);
  const statusRef = useRef<SaveState>("saved");
  statusRef.current = status;
  const live = useLive(props.dir, setLiveError);
  const assets = useAssets(props.dir, ws?.manifest.id ?? "", doc?.revision ?? 0);

  useEffect(() => {
    shell().then((s) => setBrowser(s.browser));
  }, []);

  // Selecting something shows its settings, not a site-wide panel.
  const setSelected = useCallback((path: string) => {
    setSelectedState(path);
    setPanel("");
    if (path) setShowInspector(true);
  }, []);

  // Before Studio closes: wait for autosave (it runs within a second of the
  // last edit), then ask only if something cannot be saved.
  const { guard } = props;
  useEffect(() => {
    guard.current = async () => {
      for (let waited = 0; waited < 15_000; waited += 100) {
        const s = statusRef.current;
        if (s === "saved") return true;
        if (s !== "dirty" && s !== "saving") break;
        await new Promise((r) => setTimeout(r, 100));
      }
      const why = unsavedReason[statusRef.current] ?? "saving is taking too long";
      return askConfirm(`Some changes are not saved: ${why}. Leave Studio and lose them?`, { ok: "Leave Studio", danger: true });
    };
    return () => {
      guard.current = null;
    };
  }, [guard]);

  const load = useCallback(async () => {
    try {
      const w = await Desktop.LoadWorkspace(props.dir);
      const d = toDoc(w.design);
      setWs(w);
      docRef.current = d;
      setDocState(d);
      setPast([]);
      setFuture([]);
      setStatus("saved");
      setIssues([]);
      setPageId((cur) => cur || d?.pages?.find((p) => p.home)?.id || d?.pages?.[0]?.id || "");
      document.title = `${w.manifest.name} — Studiora`;
    } catch (e) {
      setLoadError(errorMessage(e));
    }
  }, [props.dir]);

  useEffect(() => {
    load();
  }, [load]);

  // show puts a document on screen and schedules its save.
  const show = (next: Doc) => {
    docRef.current = next;
    setDocState(next);
    setStatus("dirty");
  };

  // edit records an undo step and schedules a save.
  const edit = useCallback(
    (next: Doc, select?: string) => {
      const cur = docRef.current;
      if (cur) setPast((p) => [...p.slice(-(HISTORY - 1)), cur]);
      setFuture([]);
      show(next);
      if (select !== undefined) setSelected(select);
    },
    [setSelected],
  );

  // Undo and redo keep the revision of the latest save, so the restored
  // document saves on top of it rather than conflicting with it.
  const undo = useCallback(() => {
    const cur = docRef.current;
    if (!past.length || !cur) return;
    setFuture((f) => [cur, ...f].slice(0, HISTORY));
    setPast(past.slice(0, -1));
    show({ ...past[past.length - 1], revision: cur.revision });
  }, [past]);

  const redo = useCallback(() => {
    const cur = docRef.current;
    if (!future.length || !cur) return;
    setPast((p) => [...p.slice(-(HISTORY - 1)), cur]);
    setFuture(future.slice(1));
    show({ ...future[0], revision: cur.revision });
  }, [future]);

  const keys = useRef<{ undo: () => void; redo: () => void; copy?: () => void; paste?: () => void }>({ undo, redo });
  keys.current = { ...keys.current, undo, redo };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      // Ctrl+C and Ctrl+V copy and paste elements (R23), but never while
      // words are being edited or selected: those stay the system's.
      if ((k === "c" || k === "v") && !e.shiftKey) {
        const t = e.target as HTMLElement;
        if (t.isContentEditable || t.tagName === "SELECT" || (window.getSelection()?.toString() ?? "") !== "") return;
        if (k === "c" && keys.current.copy) keys.current.copy();
        else if (k === "v" && keys.current.paste) keys.current.paste();
        else return;
        e.preventDefault();
        return;
      }
      if (k === "z" && !e.shiftKey) keys.current.undo();
      else if (k === "y" || (k === "z" && e.shiftKey)) keys.current.redo();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Autosave: one save at a time; edits made during a save are kept and
  // saved next, on top of the new revision.
  useEffect(() => {
    if (status !== "dirty" || inFlight.current) return;
    const t = setTimeout(
      async () => {
        const snapshot = docRef.current;
        if (!snapshot) return;
        inFlight.current = true;
        setStatus("saving");
        try {
          const out = await Desktop.SaveDesign(props.dir, fromDoc(snapshot));
          if (out.saved && out.design) {
            const saved = toDoc(out.design)!;
            const changed = docRef.current !== snapshot;
            const next = changed ? { ...docRef.current!, revision: saved.revision } : saved;
            docRef.current = next;
            setDocState(next);
            setIssues([]);
            setMessage(out.liveError ? `Saved, but the live site could not be updated: ${out.liveError}` : "");
            setStatus(changed ? "dirty" : "saved");
          } else if (out.conflict) {
            setStatus("conflict");
          } else {
            setIssues(out.issues ?? []);
            // An edit made during the save may fix the problems: save it.
            setStatus(docRef.current !== snapshot ? "dirty" : "invalid");
          }
        } catch (e) {
          setMessage(errorMessage(e));
          setStatus("error");
        } finally {
          inFlight.current = false;
        }
      },
      urgent.current ? 0 : prefs.autosaveMs,
    );
    urgent.current = false;
    return () => clearTimeout(t);
  }, [status, doc, props.dir, saveTick, prefs.autosaveMs]);

  const page = doc?.pages?.find((p) => p.id === pageId) ?? doc?.pages?.[0];

  const copySelection = useCallback(() => {
    const n = doc && selected ? getNode(doc, selected) : undefined;
    if (!n) return;
    copyNode(n);
    setClip(readClipboard());
  }, [doc, selected]);
  const pasteClipboard = useCallback(() => {
    const n = readClipboard();
    if (!n || !doc) return;
    const r = page || selected ? insertNear(doc, selected, page ? `page:${page.id}` : "", n) : null;
    if (r) edit(r.doc, r.path);
    else setMessage(`A ${spec(n.type)?.label.toLowerCase() ?? n.type} cannot go here.`);
  }, [doc, page, selected, edit]);
  keys.current = { ...keys.current, copy: copySelection, paste: pasteClipboard };

  // R23: the library keeps sections for every project.
  const [libraryOpen, setLibraryOpen] = useState(false);
  const saveToLibrary = useCallback(async () => {
    const n = doc && selected ? getNode(doc, selected) : undefined;
    if (!n) return;
    const name = await askText("Name this section", spec(n.type)?.label ?? "Section", "Save to library");
    if (name === null) return;
    try {
      const item = await Desktop.SaveToLibrary(props.dir, name, n as never);
      setMessage(`“${item.name}” is in the library. Elements › Library… inserts it in any project.`);
    } catch (e) {
      setMessage(errorMessage(e));
    }
  }, [doc, selected, props.dir]);
  // scopeOf is where a new element goes with nothing selected: the post
  // template on screen, else the open page.
  const scopeOf = (d: Doc) => {
    const tpl = postView ? postTemplate(d, postView) : undefined;
    return tpl ? `template:${tpl.id}` : page ? `page:${page.id}` : "";
  };
  const insertNode = useCallback(
    (n: DNode) => {
      if (!doc) return;
      const r = page || selected ? insertNear(doc, selected, scopeOf(doc), n) : null;
      if (r) edit(r.doc, r.path);
      else setMessage(`A ${spec(n.type)?.label.toLowerCase() ?? n.type} cannot go here.`);
    },
    [doc, page, selected, edit, postView],
  );

  const tabs = useMemo(() => {
    if (!doc) return [];
    return studioTabs({
      doc,
      page,
      selected,
      select: setSelected,
      showPanel: (p) => {
        setSelectedState("");
        setPanel(p);
        if (p) setShowInspector(true);
      },
      edit,
      addPage: async () => {
        const title = await askText("Page title", "", "Add page");
        if (!title) return;
        const r = addPage(doc, title);
        edit(r.doc, "");
        setPageId(r.id);
      },
      deletePage: async () => {
        if (!page || page.home) return;
        if (
          getPrefs().confirmDelete &&
          !(await askConfirm(`Delete the page "${page.title}"? Menu links to it are removed too.`, {
            ok: "Delete page",
            danger: true,
          }))
        )
          return;
        edit(removePage(doc, page.id), "");
        setPageId(doc.pages?.find((p) => p.home)?.id ?? "");
      },
      insertElement: (type) => {
        const r = page || selected ? insertNear(doc, selected, scopeOf(doc), spec(type)!.make(doc)) : null;
        if (r) edit(r.doc, r.path);
      },
      clipboard: clip,
      copy: copySelection,
      paste: pasteClipboard,
      saveToLibrary,
      openLibrary: () => setLibraryOpen(true),
      postView,
      setPostView: (v) => {
        setPostViewState(v);
        setSelectedState("");
        setPanel("");
      },
    });
  }, [doc, page, selected, edit, setSelected, clip, copySelection, pasteClipboard, saveToLibrary, postView]);

  if (loadError)
    return (
      <div className="studio-error">
        <BackButton onBack={props.onBack} />
        <p className="banner error">{loadError}</p>
      </div>
    );
  if (!ws) return <p className="muted studio-error">Loading…</p>;
  if (!doc) return <PluginStudio ws={ws} onBack={props.onBack} />;

  const canvasSrc = page
    ? `/preview/${encodeURIComponent(ws.manifest.id)}/${postView ? postPreviewPath(postView) : previewPath(page)}?v=${doc.revision}`
    : "";
  const home = ws.targets?.find((t) => t.home);
  const selectedIssues = selected ? issuesAt(issues, selected) : [];
  const issuePaths = issues.map((i) => i.path);
  const activeTab = tabs.some((t) => t.id === tab) ? tab : "general";

  const addNode = (scope: string, type: string) => {
    const r = insertNear(doc, "", scope, spec(type)!.make(doc));
    if (r) edit(r.doc, r.path);
  };

  // The quick actions sit in the desktop title bar; in a browser the
  // browser is the title bar, so they move to the end of the tab row.
  const quick = (
    <>
      <SaveBadge status={status} onReload={load} />
      <button className="icon-button" onClick={undo} disabled={!past.length} title="Undo (Ctrl+Z)" aria-label="Undo">
        <Icon name="undo" size={18} />
      </button>
      <button className="icon-button" onClick={redo} disabled={!future.length} title="Redo (Ctrl+Y)" aria-label="Redo">
        <Icon name="redo" size={18} />
      </button>
      {home?.live && <LiveQuick live={live} />}
    </>
  );

  const insertImage = (src: string, alt: string, kind: "image" | "video" = "image") => {
    const node = kind === "video" ? { type: "video", props: { src } } : { type: "image", props: { src, alt } };
    const r = page || selected ? insertNear(doc, selected, page ? `page:${page.id}` : "", node) : null;
    if (r) edit(r.doc, r.path);
  };

  return (
    <AssetsContext.Provider value={assets}>
      <div className="studio">
        {browser === false && (
          <header className="quickbar">
            <BackButton onBack={props.onBack} />
            {quick}
            <div className="grow title">
              <img className="app-icon" src={brandMark} alt="" height={16} />
              <strong>{ws.manifest.name}</strong> <span className="muted">— Studiora</span>
            </div>
            <span className="badge" title="Home CMS: live preview and default export">
              {home?.name ?? ws.manifest.target}
            </span>
          </header>
        )}
        <Ribbon
          tabs={tabs}
          active={activeTab}
          fileOpen={fileOpen}
          onFile={() => {
            setFilePane("recent");
            setFileOpen((o) => !o);
          }}
          onHelp={() => {
            setFilePane("help");
            setFileOpen(true);
          }}
          onActivate={(id) => {
            setTab(id);
            setFileOpen(false);
          }}
          trailing={
            browser && (
              <div className="quick-inline">
                {quick}
                <BackButton onBack={props.onBack} />
              </div>
            )
          }
          palette={palette}
          onPalette={setPalette}
          fileMenu={
            <FileMenu
              key={filePane}
              initialPane={filePane}
              ws={ws}
              pages={doc.pages?.length ?? 0}
              revision={doc.revision}
              saved={status === "saved"}
              live={home?.live ? live : null}
              onClose={() => setFileOpen(false)}
              onSave={() => {
                urgent.current = true;
                setSaveTick((n) => n + 1);
              }}
              onExport={() => setExporting(true)}
              onFind={() => setPalette(true)}
              onPrefs={() => setPrefsOpen(true)}
              onBack={props.onBack}
              onNew={() => props.onNavigate("new")}
              onOpen={() => props.onNavigate("open")}
              onOpenRecent={(dir) => props.onNavigate({ dir })}
              onRestored={load}
            />
          }
        />
        {liveError && <LiveErrorPanel message={liveError} onDismiss={() => setLiveError("")} />}
        {message && (
          <p className="banner warn strip" role="status">
            {message}
          </p>
        )}
        {status === "invalid" && issues.length > 0 && (
          <div className="banner error strip" role="alert">
            Not saved: {issues.length} problem{issues.length > 1 ? "s" : ""} to fix.{" "}
            {issues.slice(0, 3).map((i) => (
              <button key={i.path + i.message} className="link" onClick={() => setSelected(i.path)}>
                {i.message}
              </button>
            ))}
          </div>
        )}

        <div
          className="workspace"
          style={{ gridTemplateColumns: `${showPages ? "230px" : "26px"} 1fr ${showInspector ? "300px" : "26px"}` }}
        >
          {!showPages && (
            <aside className="rail" aria-label="Page outline (folded)">
              <button
                className="rail-toggle"
                data-command="unfold-pages"
                title="Unfold the page outline"
                onClick={() => setShowPages(true)}
              >
                <Icon name="forward" size={14} />
              </button>
              <span className="rail-label">Page outline</span>
            </aside>
          )}
          <aside className="pages" aria-label="Outline" hidden={!showPages}>
            <div className="panel-head">
              <h2>Page outline</h2>
              <button
                className="rail-toggle"
                data-command="fold-pages"
                title="Fold the page outline"
                onClick={() => setShowPages(false)}
              >
                <Icon name="back" size={14} />
              </button>
            </div>
            <input
              className="page-find"
              type="search"
              placeholder="Find a page"
              aria-label="Find a page"
              value={pageFilter}
              onChange={(e) => setPageFilter(e.target.value)}
            />
            <ul className="tree">
              {doc.pages
                ?.filter((p) => p.title.toLowerCase().includes(pageFilter.trim().toLowerCase()))
                .map((p) => (
                  <li key={p.id}>
                    <button
                      className={p.id === page?.id ? "row active" : "row"}
                      onClick={() => {
                        setPageId(p.id);
                        setSelected("");
                      }}
                    >
                      <span>
                        <Icon name="page" size={16} /> {p.title}
                        {p.home && <small className="muted"> · home</small>}
                        {p.status === "draft" && <small className="muted"> · draft</small>}
                      </span>
                    </button>
                  </li>
                ))}
            </ul>
            <button
              className="outline-add"
              onClick={async () => {
                const title = await askText("Page title", "", "Add page");
                if (!title) return;
                const r = addPage(doc, title);
                edit(r.doc, "");
                setPageId(r.id);
              }}
            >
              + Add page
            </button>
          </aside>

          <main className="stage">
            {page && postView && (
              <div className="post-view-bar" role="status">
                Designing the {postTemplate(doc, postView)?.name ?? postView} template, shown with sample posts. Your real posts
                stay in the CMS.
                <button className="link" onClick={() => setPostViewState("")}>
                  Back to {page.title}
                </button>
              </div>
            )}
            {page ? (
              <Canvas
                src={canvasSrc}
                selected={selected}
                issuePaths={issuePaths}
                width={device}
                onSelect={setSelected}
                rulers={view.rulers}
                showGuides={view.guidesOn}
                guides={view.guides}
                onGuides={(guides) => setView((v) => ({ ...v, guides, guidesOn: true }))}
                rtl={rtlPreview}
              />
            ) : (
              <p className="muted canvas-empty">Add a page to start.</p>
            )}
            <div className="device-tabs" role="group" aria-label="Canvas width">
              {devices.map((d) => (
                <button
                  key={d.label}
                  aria-pressed={device === d.width}
                  onClick={() => setDevice(d.width)}
                  title={`${d.width}px wide, scaled to fit`}
                >
                  <Icon name={d.icon} size={16} /> {d.label}
                </button>
              ))}
              <span className="grow" />
              <button
                className="view-toggle"
                aria-pressed={view.rulers}
                data-command="toggle-rulers"
                onClick={() => setView((v) => ({ ...v, rulers: !v.rulers }))}
                title="Rulers in page pixels; click a ruler to add a guide"
              >
                <Icon name="width" size={13} /> Rulers
              </button>
              <button
                className="view-toggle"
                aria-pressed={view.guidesOn}
                data-command="toggle-guides"
                onClick={() => setView((v) => ({ ...v, guidesOn: !v.guidesOn }))}
                title="Show or hide the guides"
              >
                <Icon name="columns" size={13} /> Guides
                {view.guides.x.length + view.guides.y.length ? ` (${view.guides.x.length + view.guides.y.length})` : ""}
              </button>
              <button
                className="view-toggle"
                aria-pressed={rtlPreview}
                data-command="toggle-rtl"
                onClick={() => setRtlPreview((on) => !on)}
                title="Preview the page right to left, as in Arabic or Hebrew (the design is not changed)"
              >
                <Icon name="alignRight" size={13} /> Right to left
              </button>
              <button
                className="view-toggle"
                data-command="clear-guides"
                disabled={!view.guides.x.length && !view.guides.y.length}
                onClick={() => setView((v) => ({ ...v, guides: { x: [], y: [] } }))}
                title={view.guides.x.length || view.guides.y.length ? "Remove every guide" : "No guides to clear"}
              >
                Clear guides
              </button>
              <span className="canvas-size">{device.toLocaleString()} px wide</span>
            </div>
          </main>

          {!showInspector && (
            <aside className="rail" aria-label="Inspector (folded)">
              <button
                className="rail-toggle"
                data-command="unfold-inspector"
                title="Unfold the inspector"
                onClick={() => setShowInspector(true)}
              >
                <Icon name="back" size={14} />
              </button>
              <span className="rail-label">Inspector</span>
            </aside>
          )}
          <aside className="inspector" aria-label="Inspector" hidden={!showInspector}>
            <div className="panel-head">
              <h2>Inspector</h2>
              <button
                className="rail-toggle"
                data-command="fold-inspector"
                title="Fold the inspector"
                onClick={() => setShowInspector(false)}
              >
                <Icon name="forward" size={14} />
              </button>
            </div>
            {panel === "structure" ? (
              <div className="structure-panel">
                <button className="link" onClick={() => setPanel("")}>
                  ← {page?.title ?? "Page"} settings
                </button>
                <h3>Templates and parts</h3>
                <p className="muted small">
                  Every node of each template and part. The Header, Footer and Container tabs select their own region directly.
                </p>
                <h4 className="section-label">Templates</h4>
                <ScopeList
                  kind="template"
                  items={doc.templates ?? []}
                  selected={selected}
                  onSelect={setSelected}
                  onAdd={addNode}
                />
                <h4 className="section-label">Parts</h4>
                <ScopeList kind="part" items={doc.parts ?? []} selected={selected} onSelect={setSelected} onAdd={addNode} />
              </div>
            ) : panel ? (
              <SitePanel panel={panel} doc={doc} onChange={edit} onClose={() => setPanel("")} onInsertImage={insertImage} />
            ) : selected && getNode(doc, selected) ? (
              <>
                <button className="link" onClick={() => setSelected("")}>
                  ← {page?.title ?? "Page"} settings
                </button>
                <NodeInspector doc={doc} path={selected} issues={selectedIssues} onChange={edit} />
              </>
            ) : page ? (
              <PageSettings doc={doc} pageId={page.id} onChange={edit} />
            ) : null}
          </aside>
        </div>

        {prefsOpen && <PrefsDialog onClose={() => setPrefsOpen(false)} />}
        {libraryOpen && (
          <LibraryDialog
            dir={props.dir}
            canInsert={page || selected ? undefined : "Add a page first"}
            onInsert={insertNode}
            onClose={() => setLibraryOpen(false)}
          />
        )}
        {exporting && (
          <ExportDialog
            dir={props.dir}
            targets={ws.targets ?? []}
            dirty={status !== "saved"}
            onClose={() => setExporting(false)}
          />
        )}
      </div>
    </AssetsContext.Provider>
  );
}

function SaveBadge(props: { status: SaveState; onReload: () => void }) {
  const text: Record<SaveState, string> = {
    saved: "All changes saved",
    dirty: "Unsaved changes…",
    saving: "Saving…",
    invalid: "Not saved: fix the problems",
    conflict: "Changed elsewhere",
    error: "Save failed",
  };
  return (
    <span className={`save ${props.status}`} role="status">
      {text[props.status]}
      {props.status === "conflict" && (
        <button className="link" onClick={props.onReload}>
          Reload
        </button>
      )}
    </span>
  );
}

// ScopeList shows parts or templates with their top-level elements, so
// containers and template-only nodes are easy to select.
function ScopeList(props: {
  kind: "part" | "template";
  items: { id: string; name: string; nodes: DNode[] | null }[];
  selected: string;
  onSelect: (p: string) => void;
  onAdd: (scope: string, type: string) => void;
}) {
  return (
    <ul className="tree">
      {props.items.map((it) => (
        <li key={it.id}>
          <details>
            <summary>
              <Icon name={props.kind === "part" ? "part" : "template"} size={16} /> {it.name}
            </summary>
            <ul className="tree nested">
              {(it.nodes ?? []).map((n, i) => {
                const path = `${props.kind}:${it.id}/${i}`;
                return (
                  <li key={path}>
                    <button className={props.selected === path ? "row active" : "row"} onClick={() => props.onSelect(path)}>
                      {spec(n.type)?.label ?? n.type}
                    </button>
                  </li>
                );
              })}
              <li>
                <button className="row muted" onClick={() => props.onAdd(`${props.kind}:${it.id}`, "group")}>
                  + Add group
                </button>
              </li>
            </ul>
          </details>
        </li>
      ))}
    </ul>
  );
}

function PageSettings(props: { doc: Doc; pageId: string; onChange: (d: Doc, select?: string) => void }) {
  const { doc } = props;
  const page = doc.pages?.find((p) => p.id === props.pageId);
  if (!page) return null;
  const seo = page.seo ?? {};
  const setSEO = (patch: PageSEO) => props.onChange(updatePage(doc, page.id, { seo: { ...seo, ...patch } }));
  return (
    <div className="inspector-body">
      <h3>Page</h3>
      <div className="field compact">
        <label htmlFor="pg-title">Title</label>
        <input
          id="pg-title"
          value={page.title}
          onChange={(e) => props.onChange(updatePage(doc, page.id, { title: e.target.value }))}
        />
      </div>
      {!page.home && (
        <div className="field compact">
          <label htmlFor="pg-slug">Address</label>
          <input
            id="pg-slug"
            value={page.slug}
            onChange={(e) => props.onChange(updatePage(doc, page.id, { slug: e.target.value }))}
          />
        </div>
      )}
      <div className="field compact">
        <label htmlFor="pg-status">Status</label>
        <select
          id="pg-status"
          value={page.status}
          onChange={(e) =>
            props.onChange(
              updatePage(doc, page.id, {
                status: e.target.value as "draft" | "publish",
              }),
            )
          }
        >
          <option value="draft">Draft</option>
          <option value="publish">Published</option>
        </select>
      </div>
      <div className="field compact">
        <label htmlFor="pg-template">Template</label>
        <select
          id="pg-template"
          value={page.template ?? ""}
          onChange={(e) => props.onChange(updatePage(doc, page.id, { template: e.target.value }))}
        >
          <option value="">Automatic ({page.home ? "front page, else page" : "page"})</option>
          {doc.templates?.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </div>
      <details>
        <summary>Search and sharing</summary>
        <div className="field compact">
          <label htmlFor="pg-seo-title">Search title</label>
          <input
            id="pg-seo-title"
            maxLength={200}
            value={seo.title ?? ""}
            placeholder={page.title}
            onChange={(e) => setSEO({ title: e.target.value })}
          />
        </div>
        <div className="field compact">
          <label htmlFor="pg-seo-description">Search description</label>
          <input
            id="pg-seo-description"
            maxLength={500}
            value={seo.description ?? ""}
            onChange={(e) => setSEO({ description: e.target.value })}
          />
        </div>
        <div className="field compact">
          <label htmlFor="pg-seo-image">Page sharing image</label>
          <ShareImageField id="pg-seo-image" value={seo.shareImage ?? ""} onChange={(shareImage) => setSEO({ shareImage })} />
          <small className="muted">Leave empty to use the website’s default image.</small>
        </div>
        <div className="field compact">
          <label>
            <input type="checkbox" checked={!!seo.noIndex} onChange={(e) => setSEO({ noIndex: e.target.checked })} /> Hide from
            search engines
          </label>
          <small className="muted">A published page still opens for visitors who have its address.</small>
        </div>
      </details>
      <p className="muted small">
        Click anything on the canvas to edit it. Insert elements from the <strong>Elements</strong> tab: they go after the
        selection, or at the end of the page.
      </p>
    </div>
  );
}

// LiveErrorPanel shows why the live site failed, including the runtime's
// log tail, so a port clash or an offline first boot can be diagnosed.
function LiveErrorPanel(props: { message: string; onDismiss: () => void }) {
  const [summary, ...rest] = props.message.split(": ");
  return (
    <div className="banner error strip live-panel" role="alert">
      <div className="live-panel-head">
        <strong>Live preview failed.</strong> <span>{summary}</span>
        <button className="link" onClick={props.onDismiss}>
          Dismiss
        </button>
      </div>
      {rest.length > 0 && <pre>{rest.join(": ")}</pre>}
    </div>
  );
}

// BackButton returns to the project list in the same window. Leaving saves
// what is pending and stops this project's live preview.
function BackButton(props: { onBack: () => void }) {
  return (
    <button className="back" onClick={props.onBack} title="Back to your projects (stops this project's live preview)">
      ← Projects
    </button>
  );
}

// PluginStudio: plugins are code, edited in the user's editor; Studio runs
// and exports them.
function PluginStudio(props: { ws: Workspace; onBack: () => void }) {
  const { ws } = props;
  const [exporting, setExporting] = useState(false);
  const [liveError, setLiveError] = useState("");
  const live = useLive(ws.dir, setLiveError);
  const home = ws.targets?.find((t) => t.home);
  return (
    <div className="studio plugin">
      <header className="quickbar">
        <BackButton onBack={props.onBack} />
        <strong>{ws.manifest.name}</strong>
        <span className="badge">{home?.name ?? ws.manifest.target} plugin</span>
        <div className="grow" />
        {home?.live && <LiveButtons live={live} />}
        <button className="primary" onClick={() => setExporting(true)}>
          Export…
        </button>
      </header>
      {liveError && <LiveErrorPanel message={liveError} onDismiss={() => setLiveError("")} />}
      <main className="plugin-body">
        <h1>Plugin project</h1>
        <p>
          The plugin's code is in <code>{ws.dir}/plugin</code>. Edit it in your code editor. The live preview runs a copy of it on
          a local {home?.name ?? "CMS"}; stop and start the live preview to pick up code changes.
        </p>
        <p className="muted">
          Plugins are written for one CMS and cannot be exported to another. A visual builder for plugin features (content types,
          fields, settings, blocks) that compiles per CMS is on the roadmap.
        </p>
      </main>
      {exporting && <ExportDialog dir={ws.dir} targets={ws.targets ?? []} dirty={false} onClose={() => setExporting(false)} />}
    </div>
  );
}
