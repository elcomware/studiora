import { useEffect, useState } from "react";
import type { Workspace } from "../api";
import { Icon, type IconName } from "./icons";
import type { Live } from "./live";

// Backstage: the File tab's full panel, for what concerns the project as a
// whole rather than the design (TemplateToaster's File menu).

type Section = "info" | "live" | "export" | "new" | "open" | "prefs";

export function Backstage(props: {
  ws: Workspace;
  pages: number;
  revision: number;
  live: Live | null;
  onClose: () => void;
  onExport: () => void;
  onBack: () => void;
  onNew: () => void;
  onOpen: () => void;
}) {
  const [section, setSection] = useState<Section>("info");
  const { ws } = props;
  const home = ws.targets?.find((t) => t.home);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && props.onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [props]);

  const nav: { id: Section; label: string; icon: IconName }[] = [
    { id: "info", label: "Project", icon: "info" },
    ...(props.live ? [{ id: "live" as const, label: "Live site", icon: "live" as const }] : []),
    { id: "export", label: "Export", icon: "export" },
    { id: "new", label: "New project", icon: "new" },
    { id: "open", label: "Open project", icon: "open" },
    { id: "prefs", label: "Preferences", icon: "prefs" },
  ];

  return (
    <div className="backstage" role="region" aria-label="File">
      <nav>
        <button className="backstage-close" onClick={props.onClose}>
          <Icon name="back" /> Back to the design
        </button>
        {nav.map((n) => (
          <button key={n.id} aria-current={section === n.id ? "page" : undefined} onClick={() => setSection(n.id)}>
            <Icon name={n.icon} /> {n.label}
          </button>
        ))}
        <button onClick={props.onBack}>
          <Icon name="back" /> Close project
        </button>
      </nav>
      <section className="backstage-body">
        {section === "info" && (
          <>
            <h2>{ws.manifest.name}</h2>
            <dl className="facts">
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
            <p className="muted">
              The design lives in <code>design/site.json</code> in this folder. Every save writes it; the canvas, the live site
              and every export are built from it.
            </p>
          </>
        )}
        {section === "live" && props.live && (
          <>
            <h2>Live site</h2>
            <p>
              Runs this project on a local {home?.name ?? "CMS"}. Every save updates it, pages included. Leaving Studio stops it.
            </p>
            <LiveButtons live={props.live} />
            <p className="muted small">
              Status: {props.live.site?.state ?? "stopped"}
              {props.live.site?.url ? ` · ${props.live.site.url}` : ""}
            </p>
          </>
        )}
        {section === "export" && (
          <>
            <h2>Export</h2>
            <p>Build an installable package for any supported CMS. Each export says what the CMS can and cannot show.</p>
            <button
              className="primary"
              onClick={() => {
                props.onClose();
                props.onExport();
              }}
            >
              Choose a CMS and export
            </button>
          </>
        )}
        {section === "new" && (
          <>
            <h2>New project</h2>
            <p>Closes this project (saving it first) and starts the new-project wizard.</p>
            <button className="primary" onClick={props.onNew}>
              Start a new project
            </button>
          </>
        )}
        {section === "open" && (
          <>
            <h2>Open project</h2>
            <p>Closes this project (saving it first) and opens another Studiora project folder.</p>
            <button className="primary" onClick={props.onOpen}>
              Choose a project folder
            </button>
          </>
        )}
        {section === "prefs" && (
          <>
            <h2>Preferences</h2>
            <p className="muted">
              Not available yet. Planned: interface language, units (px or rem), autosave delay and the default home CMS.
            </p>
          </>
        )}
      </section>
    </div>
  );
}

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
