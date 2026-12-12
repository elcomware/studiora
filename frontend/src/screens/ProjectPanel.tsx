import { useEffect, useState } from "react";
import { Desktop, errorMessage, type Workspace } from "../api";
import { shell, studioPath, studioTab } from "../shell";

const kindLabel: Record<string, string> = { site: "Website", theme: "Theme only", plugin: "Plugin only" };

export function ProjectPanel(props: { dir: string; onForget: () => void }) {
  const [ws, setWs] = useState<Workspace | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [browser, setBrowser] = useState(false);

  useEffect(() => {
    shell().then((sh) => setBrowser(sh.browser));
  }, []);

  useEffect(() => {
    Desktop.LoadWorkspace(props.dir)
      .then(setWs)
      .catch((e) => setError(errorMessage(e)));
  }, [props.dir]);

  async function openStudio() {
    setBusy(true);
    setError("");
    // Open the tab before any await: browsers only allow a new tab in direct
    // response to the click. It is pointed at Studio once the project checks out.
    const tab = browser && ws ? window.open("", studioTab(ws.manifest.id)) : null;
    try {
      const sum = await Desktop.OpenStudio(props.dir);
      if (browser) {
        if (!tab) throw new Error("The browser blocked the Studio tab. Allow pop-ups for this page and try again.");
        if (!tab.location.search.includes("studio=")) tab.location.href = studioPath(sum.dir);
        tab.focus();
      }
    } catch (e) {
      if (tab && tab.location.href === "about:blank") tab.close();
      setError(errorMessage(e));
    } finally {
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
        Studio opens in its own {browser ? "browser tab" : "window"}: pages on the left, the canvas in the middle, settings for whatever you select on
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
