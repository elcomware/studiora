import { useCallback, useEffect, useRef, useState } from "react";
import { Desktop, errorMessage, fromDoc, toDoc, type Issue, type Site, type Workspace } from "../api";
import { Canvas } from "./Canvas";
import { addPage, getNode, insert, issuesAt, previewPath, removePage, setColor, spec, updatePage, type Doc, type DNode } from "./doc";
import { ExportDialog } from "./ExportDialog";
import { shell } from "../shell";
import { NodeInspector } from "./Inspector";

// Studio: pages on the left, the canvas in the middle, settings for the
// selection on the right. Edits are local and autosaved; the canvas shows
// the last saved design, so what you see is what every target compiles.

type SaveState = "saved" | "dirty" | "saving" | "invalid" | "conflict" | "error";

// LeaveGuard resolves true when Studio may close: pending edits are saved,
// or the user agreed to leave changes that cannot be saved.
export type LeaveGuard = () => Promise<boolean>;
type StudioProps = { dir: string; onBack: () => void; guard: { current: LeaveGuard | null } };

const unsavedReason: Partial<Record<SaveState, string>> = {
  invalid: "the design has problems to fix",
  conflict: "the design changed elsewhere",
  error: "the last save failed",
};
const AUTOSAVE_MS = 600;
const devices = [
  { label: "Desktop", width: null },
  { label: "Tablet", width: 820 },
  { label: "Mobile", width: 390 },
] as const;

export function Studio(props: StudioProps) {
  const [ws, setWs] = useState<Workspace | null>(null);
  const [doc, setDocState] = useState<Doc | null>(null);
  const [past, setPast] = useState<Doc[]>([]);
  const [status, setStatus] = useState<SaveState>("saved");
  const [issues, setIssues] = useState<Issue[]>([]);
  const [message, setMessage] = useState("");
  const [pageId, setPageId] = useState("");
  const [selected, setSelected] = useState("");
  const [device, setDevice] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [liveError, setLiveError] = useState("");
  const docRef = useRef<Doc | null>(null);
  const inFlight = useRef(false);
  const statusRef = useRef<SaveState>("saved");
  statusRef.current = status;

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
      return window.confirm(`Some changes are not saved: ${why}. Leave Studio and lose them?`);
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

  // edit records an undo step and schedules a save.
  const edit = useCallback((next: Doc, select?: string) => {
    const cur = docRef.current;
    if (cur) setPast((p) => [...p.slice(-49), cur]);
    docRef.current = next;
    setDocState(next);
    setStatus("dirty");
    if (select !== undefined) setSelected(select);
  }, []);

  const undo = useCallback(() => {
    setPast((p) => {
      if (!p.length || !docRef.current) return p;
      const prev = { ...p[p.length - 1], revision: docRef.current.revision };
      docRef.current = prev;
      setDocState(prev);
      setStatus("dirty");
      return p.slice(0, -1);
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "z" && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo]);

  // Autosave: one save at a time; edits made during a save are kept and
  // saved next, on top of the new revision.
  useEffect(() => {
    if (status !== "dirty" || inFlight.current) return;
    const t = setTimeout(async () => {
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
          setStatus("invalid");
        }
      } catch (e) {
        setMessage(errorMessage(e));
        setStatus("error");
      } finally {
        inFlight.current = false;
      }
    }, AUTOSAVE_MS);
    return () => clearTimeout(t);
  }, [status, doc, props.dir]);

  if (loadError)
    return (
      <div className="studio-error">
        <BackButton onBack={props.onBack} />
        <p className="banner error">{loadError}</p>
      </div>
    );
  if (!ws) return <p className="muted studio-error">Loading…</p>;
  if (!doc) return <PluginStudio ws={ws} onBack={props.onBack} />;

  const page = doc.pages?.find((p) => p.id === pageId) ?? doc.pages?.[0];
  const canvasSrc = page ? `/preview/${encodeURIComponent(ws.manifest.id)}/${previewPath(page)}?v=${doc.revision}` : "";
  const home = ws.targets?.find((t) => t.home);
  const selectedIssues = selected ? issuesAt(issues, selected) : [];
  const issuePaths = issues.map((i) => i.path);

  const addNode = (scope: string, type: string) => {
    const r = insert(doc, scope, spec(type)!.make(doc));
    if (r) edit(r.doc, r.path);
  };

  return (
    <div className="studio">
      <header className="topbar">
        <BackButton onBack={props.onBack} />
        <strong>{ws.manifest.name}</strong>
        <span className="badge" title="Home CMS: live preview and default export">
          {home?.name ?? ws.manifest.target}
        </span>
        <SaveBadge status={status} onReload={load} />
        <div className="grow" />
        <div className="segmented" role="group" aria-label="Canvas width">
          {devices.map((d) => (
            <button key={d.label} aria-pressed={device === d.width} onClick={() => setDevice(d.width)}>
              {d.label}
            </button>
          ))}
        </div>
        <button onClick={undo} disabled={!past.length} title="Undo (Ctrl+Z)">
          Undo
        </button>
        {home?.live && <LiveControl dir={props.dir} onError={setLiveError} />}
        <button className="primary" onClick={() => setExporting(true)}>
          Export as…
        </button>
      </header>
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

      <aside className="pages">
        <h2 className="section-label">Pages</h2>
        <ul className="tree">
          {doc.pages?.map((p) => (
            <li key={p.id}>
              <button
                className={p.id === page?.id ? "row active" : "row"}
                onClick={() => {
                  setPageId(p.id);
                  setSelected("");
                }}
              >
                <span>
                  {p.title}
                  {p.home && <small className="muted"> · home</small>}
                  {p.status === "draft" && <small className="muted"> · draft</small>}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <button
          onClick={() => {
            const title = window.prompt("Page title");
            if (!title) return;
            const r = addPage(doc, title);
            edit(r.doc, "");
            setPageId(r.id);
          }}
        >
          + Add page
        </button>

        <h2 className="section-label">Header, footer and parts</h2>
        <ScopeList kind="part" items={doc.parts ?? []} doc={doc} selected={selected} onSelect={setSelected} onAdd={addNode} />
        <h2 className="section-label">Templates</h2>
        <ScopeList kind="template" items={doc.templates ?? []} doc={doc} selected={selected} onSelect={setSelected} onAdd={addNode} />
      </aside>

      <main className="stage">
        {page ? (
          <Canvas src={canvasSrc} selected={selected} issuePaths={issuePaths} width={device} onSelect={setSelected} />
        ) : (
          <p className="muted">Add a page to start.</p>
        )}
      </main>

      <aside className="inspector">
        {selected && getNode(doc, selected) ? (
          <>
            <button className="link" onClick={() => setSelected("")}>
              ← {page?.title ?? "Page"} settings
            </button>
            <NodeInspector doc={doc} path={selected} issues={selectedIssues} onChange={edit} />
          </>
        ) : page ? (
          <PageSettings
            doc={doc}
            pageId={page.id}
            onChange={edit}
            onAdd={(type) => addNode(`page:${page.id}`, type)}
            onDeleted={() => setPageId(doc.pages?.find((p) => p.home)?.id ?? "")}
          />
        ) : null}
      </aside>

      {exporting && <ExportDialog dir={props.dir} targets={ws.targets ?? []} dirty={status !== "saved"} onClose={() => setExporting(false)} />}
    </div>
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
  doc: Doc;
  selected: string;
  onSelect: (p: string) => void;
  onAdd: (scope: string, type: string) => void;
}) {
  return (
    <ul className="tree">
      {props.items.map((it) => (
        <li key={it.id}>
          <details>
            <summary>{it.name}</summary>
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

function PageSettings(props: {
  doc: Doc;
  pageId: string;
  onChange: (d: Doc, select?: string) => void;
  onAdd: (type: string) => void;
  onDeleted: () => void;
}) {
  const { doc } = props;
  const page = doc.pages?.find((p) => p.id === props.pageId);
  if (!page) return null;
  return (
    <div className="inspector-body">
      <h3>Page</h3>
      <div className="field compact">
        <label htmlFor="pg-title">Title</label>
        <input id="pg-title" value={page.title} onChange={(e) => props.onChange(updatePage(doc, page.id, { title: e.target.value }))} />
      </div>
      {!page.home && (
        <div className="field compact">
          <label htmlFor="pg-slug">Address</label>
          <input id="pg-slug" value={page.slug} onChange={(e) => props.onChange(updatePage(doc, page.id, { slug: e.target.value }))} />
        </div>
      )}
      <div className="field compact">
        <label htmlFor="pg-status">Status</label>
        <select
          id="pg-status"
          value={page.status}
          onChange={(e) => props.onChange(updatePage(doc, page.id, { status: e.target.value as "draft" | "publish" }))}
        >
          <option value="draft">Draft (not exported)</option>
          <option value="publish">Published</option>
        </select>
      </div>
      <p className="muted small">Click anything on the canvas to edit it. Add new elements to the end of this page:</p>
      <div className="palette">
        {["heading", "paragraph", "button", "image", "group", "columns", "spacer"].map((t) => (
          <button key={t} onClick={() => props.onAdd(t)}>
            {spec(t)?.label}
          </button>
        ))}
      </div>
      {!page.home && (
        <button
          className="danger"
          onClick={() => {
            if (!window.confirm(`Delete the page "${page.title}"? Menu links to it are removed too.`)) return;
            props.onChange(removePage(doc, page.id), "");
            props.onDeleted();
          }}
        >
          Delete page
        </button>
      )}

      <h3>Site colours</h3>
      {doc.tokens.colors?.map((c) => (
        <div key={c.slug} className="field compact inline">
          <label htmlFor={`c-${c.slug}`}>{c.name}</label>
          <input id={`c-${c.slug}`} type="color" value={c.value} onChange={(e) => props.onChange(setColor(doc, c.slug, e.target.value))} />
        </div>
      ))}
    </div>
  );
}

// LiveControl runs the project on its home CMS (WordPress via Playground)
// and opens it in the browser.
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

function LiveControl(props: { dir: string; onError: (message: string) => void }) {
  const [site, setSite] = useState<Site | null>(null);
  const [busy, setBusy] = useState(false);
  const setError = props.onError;

  useEffect(() => {
    Desktop.LiveStatus(props.dir).then(setSite).catch(() => undefined);
  }, [props.dir]);

  async function start() {
    setBusy(true);
    setError("");
    try {
      const check = await Desktop.CheckLive(props.dir);
      if (!check.ok) {
        setError(check.message);
        return;
      }
      setSite(await Desktop.StartLive(props.dir));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function stop() {
    setBusy(true);
    try {
      await Desktop.StopLive(props.dir);
      setSite(await Desktop.LiveStatus(props.dir));
    } finally {
      setBusy(false);
    }
  }

  // The desktop app asks Go to open the system browser; in the browser
  // shell the page is already in a browser, so it opens a tab itself.
  async function openLive(url: string) {
    setError("");
    try {
      if ((await shell()).browser) {
        // With noopener, window.open returns null even on success, so there
        // is nothing to check here.
        window.open(url, "_blank", "noopener");
      } else {
        await Desktop.OpenLive(url);
      }
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  const running = site?.state === "running";
  return (
    <span className="live">
      {running ? (
        <>
          <button onClick={() => openLive(site!.url)}>Open live site</button>
          <button onClick={stop} disabled={busy}>
            Stop
          </button>
        </>
      ) : (
        <button onClick={start} disabled={busy} title="Run this project on its CMS locally">
          {busy ? "Starting live site…" : "Live preview"}
        </button>
      )}
    </span>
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
  const home = ws.targets?.find((t) => t.home);
  return (
    <div className="studio plugin">
      <header className="topbar">
        <BackButton onBack={props.onBack} />
        <strong>{ws.manifest.name}</strong>
        <span className="badge">{home?.name ?? ws.manifest.target} plugin</span>
        <div className="grow" />
        {home?.live && <LiveControl dir={ws.dir} onError={setLiveError} />}
        <button className="primary" onClick={() => setExporting(true)}>
          Export…
        </button>
      </header>
      {liveError && <LiveErrorPanel message={liveError} onDismiss={() => setLiveError("")} />}
      <main className="plugin-body">
        <h1>Plugin project</h1>
        <p>
          The plugin's code is in <code>{ws.dir}/plugin</code>. Edit it in your code editor. The live preview runs a copy
          of it on a local {home?.name ?? "CMS"}; stop and start the live preview to pick up code changes.
        </p>
        <p className="muted">
          Plugins are written for one CMS and cannot be exported to another. A visual builder for plugin features (content
          types, fields, settings, blocks) that compiles per CMS is on the roadmap.
        </p>
      </main>
      {exporting && <ExportDialog dir={ws.dir} targets={ws.targets ?? []} dirty={false} onClose={() => setExporting(false)} />}
    </div>
  );
}
