import { useCallback, useEffect, useState } from "react";
import { Desktop, errorMessage, type RecentEntry } from "./api";
import { NewProject } from "./screens/NewProject";
import { ProjectPanel } from "./screens/ProjectPanel";
import { shell } from "./shell";

type View = { kind: "home" } | { kind: "new" } | { kind: "project"; dir: string };

export default function App() {
  const [view, setView] = useState<View>({ kind: "home" });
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

  async function openExisting() {
    setError("");
    try {
      const dir = (await shell()).browser
        ? (window.prompt("Full path of a Studiora project folder (the one holding studiora.json):") ?? "").trim()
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
        <div className="brand">Studiora</div>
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
              Pick what you are building and which CMS it is for, start from a template or blank, and design pages, headers
              and menus on the canvas. A design is built once and can be exported for WordPress, as plain HTML, and for
              more CMSs as they arrive.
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
