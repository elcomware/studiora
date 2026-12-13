import { useEffect, useState } from "react";
import { Desktop, errorMessage, type ExportResult, type Issue, type TargetChoice } from "../api";
import { askText } from "../dialogs";
import { shell } from "../shell";

// "Export as…": every target is listed. Planned ones and ones that cannot
// take this project say why; for the rest the compatibility report is
// shown before anything is written. It saves a zip or a folder (atlas
// screen 26) into the project's exports folder or a folder you choose,
// and never over anything that is already there.

export function ExportDialog(props: { dir: string; targets: TargetChoice[]; dirty: boolean; onClose: () => void }) {
  const firstUsable = props.targets.find((t) => t.home && t.usable) ?? props.targets.find((t) => t.usable);
  const [target, setTarget] = useState(firstUsable?.id ?? "");
  const [issues, setIssues] = useState<Issue[] | null>(null);
  const [result, setResult] = useState<ExportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [folder, setFolder] = useState(false);
  const [dest, setDest] = useState("");

  useEffect(() => {
    setIssues(null);
    setResult(null);
    setError("");
    if (!target) return;
    Desktop.Compatibility(props.dir, target)
      .then((i) => setIssues(i ?? []))
      .catch((e) => setError(errorMessage(e)));
  }, [props.dir, target]);

  async function run() {
    setBusy(true);
    setError("");
    try {
      setResult(await Desktop.ExportTo(props.dir, target, { folder, dest }));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function choose() {
    setError("");
    try {
      const picked = (await shell()).browser
        ? await askText("Full path of the folder to export into:", dest, "Use this folder")
        : await Desktop.ChooseFolder("Export into this folder");
      if (picked?.trim()) setDest(picked.trim());
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={props.onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="export-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="export-title">Export as…</h2>
        {props.dirty && (
          <p className="banner warn small">Unsaved changes are being saved; the export uses the last saved design.</p>
        )}
        <fieldset className="choices">
          {props.targets.map((t) => (
            <label key={t.id} className={t.usable ? "choice" : "choice disabled"}>
              <input type="radio" name="target" checked={target === t.id} disabled={!t.usable} onChange={() => setTarget(t.id)} />
              <span className="grow">
                <strong>{t.name}</strong>
                {t.home && <small className="badge">Home</small>}
                <br />
                <small className="muted">{t.usable ? t.description : t.reason}</small>
              </span>
            </label>
          ))}
        </fieldset>

        <fieldset className="export-how">
          <legend>Save as</legend>
          <label>
            <input type="radio" name="export-as" checked={!folder} onChange={() => setFolder(false)} /> Zip
          </label>
          <label>
            <input type="radio" name="export-as" checked={folder} onChange={() => setFolder(true)} /> Folder
          </label>
          <div className="export-where">
            <span className="grow">
              <small className="muted">Into</small> {dest ? <code>{dest}</code> : <span>the project's exports folder</span>}
            </span>
            <button type="button" onClick={choose}>
              Choose folder…
            </button>
            {dest && (
              <button type="button" onClick={() => setDest("")}>
                Use exports folder
              </button>
            )}
          </div>
        </fieldset>

        {issues && issues.length > 0 && (
          <div className="banner warn">
            <strong>What this export leaves out</strong>
            <ul>
              {issues.map((i) => (
                <li key={i.path + i.message}>{i.message}</li>
              ))}
            </ul>
          </div>
        )}
        {issues && issues.length === 0 && <p className="banner ok small">Everything in this project exports to this CMS.</p>}
        {result && (
          <div className="banner ok">
            Saved:
            <ul>
              {result.artifacts?.map((a) => (
                <li key={a.path}>
                  <code>{a.path}</code> ({Math.ceil(a.bytes / 1024)} KB)
                </li>
              ))}
            </ul>
          </div>
        )}
        {error && (
          <p className="banner error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <button onClick={props.onClose}>Close</button>
          <button className="primary" disabled={!target || busy || issues === null} onClick={run}>
            {busy ? "Exporting…" : "Export"}
          </button>
        </div>
      </div>
    </div>
  );
}
