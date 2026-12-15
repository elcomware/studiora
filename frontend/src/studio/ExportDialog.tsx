import { unfinishedMediaMessage } from "./unfinishedMedia";
import { useEffect, useState } from "react";
import { Desktop, errorMessage, type ExportResult, type Issue, type TargetChoice } from "../api";
import { askText } from "../dialogs";
import { shell } from "../shell";
import { useText } from "../i18n/InterfaceLanguage";
import { CapabilityMatrix } from "./CapabilityMatrix";
import type { Doc } from "./doc";
import { ToolDialog } from "./ToolDialog";

// "Export as…": every target is listed. Planned ones and ones that cannot
// take this project say why; for the rest the compatibility report is
// shown before anything is written. It saves a zip or a folder (atlas
// screen 26) into the project's exports folder or a folder you choose,
// and never over anything that is already there.

export function ExportDialog(props: { dir: string; targets: TargetChoice[]; dirty: boolean; doc?: Doc | null; onClose: () => void }) {
  const { text, number } = useText();
  const firstUsable = props.targets.find((t) => t.home && t.usable) ?? props.targets.find((t) => t.usable);
  const [target, setTarget] = useState(firstUsable?.id ?? "");
  const [issues, setIssues] = useState<Issue[] | null>(null);
  const [result, setResult] = useState<ExportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [folder, setFolder] = useState(false);
  const [dest, setDest] = useState("");
  const blocked = issues?.some((issue) => issue.blocking) ?? false;

  useEffect(() => {
    setIssues(null);
    setResult(null);
    setError("");
    if (!target) return;
    let active = true;
    Desktop.Compatibility(props.dir, target)
      .then((i) => { if (active) setIssues(i ?? []); })
      .catch((e) => { if (active) setError(errorMessage(e)); });
    return () => { active = false; };
  }, [props.dir, target]);

  async function run() {
    if (blocked) return;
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
        ? await askText(text("export.existingPath"), dest, text("export.useFolder"))
        : await Desktop.ChooseFolder(text("export.destinationPrompt"));
      if (picked?.trim()) setDest(picked.trim());
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <ToolDialog title={text("export.title")} icon="export" onClose={props.onClose} actions={
      <button className="primary" disabled={!target || busy || issues === null || blocked} onClick={run}>
      {text(busy ? "export.working" : "export.go")}
    </button>
  }>
      {props.dirty && <p className="banner warn small">{text("export.waitSave")}</p>}
      <fieldset className="choices">
        {props.targets.map((t) => (
          <label key={t.id} className={t.usable ? "choice" : "choice disabled"}>
            <input type="radio" name="target" checked={target === t.id} disabled={!t.usable} onChange={() => setTarget(t.id)} />
            <span className="grow">
              <strong>{t.name}</strong>
              {t.home && <small className="badge">{text("export.home")}</small>}
              <br />
              <small className="muted">{t.usable ? t.description : t.reason}</small>
            </span>
          </label>
        ))}
      </fieldset>

      {props.doc && <CapabilityMatrix doc={props.doc} targets={props.targets} />}

      <fieldset className="export-how">
        <legend>{text("export.format")}</legend>
        <label>
          <input type="radio" name="export-as" checked={!folder} onChange={() => setFolder(false)} /> {text("export.zip")}
        </label>
        <label>
          <input type="radio" name="export-as" checked={folder} onChange={() => setFolder(true)} /> {text("export.folder")}
        </label>
        <div className="export-where">
          <span className="grow">
            <small className="muted">{text("export.into")}</small>{" "}
            {dest ? <code>{dest}</code> : <span>{text("export.defaultFolder")}</span>}
          </span>
          <button type="button" onClick={choose}>
            {text("wizard.chooseFolder")}
          </button>
          {dest && (
            <button type="button" onClick={() => setDest("")}>
              {text("export.useDefault")}
            </button>
          )}
        </div>
      </fieldset>

      {issues && issues.length > 0 && (
        <div className="banner warn">
          <strong>{text(blocked ? "export.finishMedia" : "export.excluded")}</strong>
          <ul>
            {issues.map((i) => {
              const key = i.code && unfinishedMediaMessage[i.code];
              return <li key={i.path + i.message}>
                {key && <code>{i.path}</code>}{key ? " " + text(key) : i.message}
              </li>;
            })}
          </ul>
        </div>
      )}
      {issues && issues.length === 0 && <p className="banner ok small">{text("export.allIncluded")}</p>}
      {result && (
        <div className="banner ok">
          {text("export.saved")}
          <ul>
            {result.artifacts?.map((a) => (
              <li key={a.path}>
                <code>{a.path}</code> ({text("export.kb", { size: number.format(Math.ceil(a.bytes / 1024)) })})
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
    </ToolDialog>
  );
}
