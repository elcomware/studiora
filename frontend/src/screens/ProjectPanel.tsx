import { useEffect, useState } from "react";
import { Desktop, errorMessage, type Workspace } from "../api";

const kindLabel: Record<string, string> = { site: "Website", theme: "Theme only", plugin: "Plugin only" };

export function ProjectPanel(props: { dir: string; onForget: () => void; onOpenStudio: (dir: string) => void }) {
  const [ws, setWs] = useState<Workspace | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Desktop.LoadWorkspace(props.dir)
      .then(setWs)
      .catch((e) => setError(errorMessage(e)));
  }, [props.dir]);

  async function openStudio() {
    setBusy(true);
    setError("");
    try {
      const sum = await Desktop.OpenStudio(props.dir);
      props.onOpenStudio(sum.dir);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  if (!ws) {
    return error ? (
      <div className="panel">
        <p className="banner error" role="alert">
          {error}
        </p>
        <button onClick={props.onForget}>Remove from recent</button>
      </div>
    ) : (
      <p className="muted">Loading…</p>
    );
  }

  const m = ws.manifest;
  const home = ws.targets?.find((t) => t.home);
  const others = (ws.targets ?? []).filter((t) => !t.home && t.usable);
  const pins = Object.entries(m.pins ?? {})
    .map(([k, v]) => `${k} ${v}`)
    .join(" · ");
  return (
    <section className="panel">
      <header>
        <h1>{m.name}</h1>
        <p className="muted">
          <code>{ws.dir}</code>
        </p>
        <dl className="facts">
          <dt>Building</dt>
          <dd>{kindLabel[m.kind] ?? m.kind}</dd>
          <dt>Home CMS</dt>
          <dd>
            {home?.name ?? m.target}
            {pins && <span className="muted"> · {pins}</span>}
          </dd>
          <dt>Also exports to</dt>
          <dd>{others.length ? others.map((t) => t.name).join(", ") : <span className="muted">Only its home CMS</span>}</dd>
          <dt>Slug</dt>
          <dd>{m.slug}</dd>
          <dt>Started from</dt>
          <dd>{m.starter.id}</dd>
        </dl>
      </header>

      <div className="actions">
        <button className="primary" disabled={busy} onClick={openStudio}>
          {busy ? "Opening…" : "Open Studio"}
        </button>
      </div>
      <p className="muted">
        Studio opens here, in place of this list; "← Projects" brings you back. Pages on the left, the canvas in the middle, settings for whatever you select on
        the right. Export and the live preview are in Studio's top bar.
      </p>
      {error && (
        <p className="banner error" role="alert">
          {error}
        </p>
      )}

      <footer className="panel-footer">
        <button className="link" onClick={props.onForget}>
          Remove from recent (keeps files)
        </button>
      </footer>
    </section>
  );
}
