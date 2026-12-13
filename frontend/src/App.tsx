import { useCallback, useEffect, useRef, useState } from "react";
import brandIcon from "./assets/studiora-icon.png";
import { askText } from "./dialogs";
import { getPrefs } from "./prefs";
import { Desktop, errorMessage, type RecentEntry } from "./api";
import { NewProject } from "./screens/NewProject";
import { ProjectPanel } from "./screens/ProjectPanel";
import { shell, studioDirFromURL, studioPath } from "./shell";
import { Studio, type LeaveGuard, type StudioNav } from "./studio/Studio";

type View = { kind: "home" } | { kind: "new" } | { kind: "project"; dir: string } | { kind: "studio"; dir: string };

// One window (ADR 0010): the project list and Studio take turns. Studio's
// address is /?studio=<dir>, so Back (the browser's, or "← Projects")
// returns to the list.
const initialView = (): View => {
  const dir = studioDirFromURL();
  return dir ? { kind: "studio", dir } : { kind: "home" };
};

export default function App() {
  const [view, setView] = useState<View>(initialView);
  const viewRef = useRef(view);
  viewRef.current = view;
  // Studio sets this: it finishes saving (or asks) before Studio closes.
  const leaveGuard = useRef<LeaveGuard | null>(null);
  // Where to go once Studio has closed: its project (default), the
  // new-project wizard or the folder chooser (File › New, File › Open).
  const afterLeave = useRef<StudioNav | null>(null);
  const [recent, setRecent] = useState<RecentEntry[]>([]);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      setRecent((await Desktop.Recent()) ?? []);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const openStudio = useCallback((dir: string) => {
    window.history.pushState({ studiora: "studio" }, "", studioPath(dir));
    setView({ kind: "studio", dir });
  }, []);

  // Preferences › Open the last project in Studio at start: once per
  // start, from the project list only, so "← Projects" stays there.
  useEffect(() => {
    if (!recent.length || sessionStorage.getItem("studiora.started")) return;
    sessionStorage.setItem("studiora.started", "1");
    if (getPrefs().reopenLast && viewRef.current.kind === "home") openStudio(recent[0].dir);
  }, [recent, openStudio]);

  // leaveStudio saves what is pending, then stops the project's live site,
  // as closing a Studio window used to. False: the user chose to stay.
  const leaveStudio = useCallback(async (dir: string) => {
    if (leaveGuard.current && !(await leaveGuard.current())) {
      afterLeave.current = null;
      return false;
    }
    try {
      const site = await Desktop.LiveStatus(dir);
      if (site.state === "running" || site.state === "starting") await Desktop.StopLive(dir);
    } catch (e) {
      setError(`The live preview could not be stopped: ${errorMessage(e)}`);
    }
    document.title = "Studiora";
    return true;
  }, []);

  // arrive shows what comes after Studio: its project, or File › New/Open.
  const openExistingRef = useRef<() => void>(() => undefined);
  const arrive = useCallback(
    (dir: string) => {
      const next = afterLeave.current;
      afterLeave.current = null;
      if (next === "new") setView({ kind: "new" });
      else if (next && typeof next === "object") openStudio(next.dir);
      else {
        setView({ kind: "project", dir });
        if (next === "open") openExistingRef.current();
      }
    },
    [openStudio],
  );

  // The browser's Back (or "← Projects") left Studio's address.
  useEffect(() => {
    const onPop = async () => {
      const cur = viewRef.current;
      const dir = studioDirFromURL();
      if (cur.kind === "studio" && dir !== cur.dir) {
        if (!(await leaveStudio(cur.dir))) {
          window.history.pushState({ studiora: "studio" }, "", studioPath(cur.dir));
          return;
        }
        await refresh();
        if (dir) setView({ kind: "studio", dir });
        else arrive(cur.dir);
      } else if (cur.kind !== "studio" && dir) {
        setView({ kind: "studio", dir });
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [leaveStudio, refresh, arrive]);

  const backToProjects = useCallback(
    async (dir: string) => {
      if (window.history.state?.studiora === "studio") {
        window.history.back(); // handled by onPop, like the browser's Back
        return;
      }
      // Opened straight at Studio's address (a reload): replace, don't go back.
      if (!(await leaveStudio(dir))) return;
      window.history.replaceState(null, "", "/");
      await refresh();
      arrive(dir);
    },
    [leaveStudio, refresh, arrive],
  );

  openExistingRef.current = openExisting;
  if (view.kind === "studio") {
    return (
      <Studio
        key={view.dir}
        dir={view.dir}
        onBack={() => backToProjects(view.dir)}
        onNavigate={(to) => {
          afterLeave.current = to;
          backToProjects(view.dir);
        }}
        guard={leaveGuard}
      />
    );
  }

  async function openExisting() {
    setError("");
    try {
      const dir = (await shell()).browser
        ? ((await askText("Full path of a Studiora project folder (the one holding studiora.json):", "", "Open")) ?? "").trim()
        : await Desktop.ChooseFolder("Open a Studiora project");
      if (!dir) return;
      const sum = await Desktop.OpenProject(dir);
      await refresh();
      setView({ kind: "project", dir: sum.dir });
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <img src={brandIcon} alt="" width={28} height={28} />
          Studiora
        </div>
        <button className="primary" onClick={() => setView({ kind: "new" })}>
          New project
        </button>
        <button onClick={openExisting}>Open folder…</button>
        <h2 className="section-label">Recent</h2>
        {recent.length === 0 ? (
          <p className="muted">No projects yet.</p>
        ) : (
          <ul className="recent">
            {recent.map((r) => (
              <li key={r.dir}>
                <button
                  className={view.kind === "project" && view.dir === r.dir ? "row active" : "row"}
                  onClick={() => setView({ kind: "project", dir: r.dir })}
                  title={r.dir}
                >
                  <span>{r.name}</span>
                  <small>{r.dir}</small>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      <main className="content">
        {error && (
          <div className="banner error" role="alert">
            {error}
          </div>
        )}

        {view.kind === "home" && (
          <section className="empty">
            <h1>Build sites, themes and plugins visually</h1>
            <p className="muted">
              Pick what you are building and which CMS it is for, start from a template or blank, and design pages, headers and
              menus on the canvas. A design is built once and can be exported for WordPress, as plain HTML, and for more CMSs as
              they arrive.
            </p>
            <button className="primary" onClick={() => setView({ kind: "new" })}>
              New project
            </button>
          </section>
        )}
        {view.kind === "new" && (
          <NewProject
            onCancel={() => setView({ kind: "home" })}
            onCreated={async (dir) => {
              await refresh();
              setView({ kind: "project", dir });
            }}
          />
        )}
        {view.kind === "project" && (
          <ProjectPanel
            key={view.dir}
            dir={view.dir}
            onOpenStudio={openStudio}
            onForget={async () => {
              await Desktop.Forget(view.dir);
              await refresh();
              setView({ kind: "home" });
            }}
          />
        )}
      </main>
    </div>
  );
}
