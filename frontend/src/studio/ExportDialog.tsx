import { ExportIssueReport } from "./ExportIssueReport";
import { useEffect, useRef, useState } from "react";
import { Desktop, errorMessage, type ExportResult, type Issue, type TargetChoice } from "../api";
import { askText } from "../dialogs";
import { shell } from "../shell";
import { useText } from "../i18n/InterfaceLanguage";
import { CapabilityMatrix } from "./CapabilityMatrix";
import type { Doc } from "./doc";
import { ToolDialog } from "./ToolDialog";
import { exportFrench } from "./exportFrench";
import { exportArrivals, exportScope } from "./exportTargets";
import { CmsLogo } from "./CmsLogo";
import { Icon } from "./icons";
import "./export.css";

// "Export as…": every target is listed. Planned ones and ones that cannot
// take this project say why; for the rest the compatibility report is
// shown before anything is written. It saves a zip or a folder (atlas
// screen 26) into the project's exports folder or a folder you choose,
// and never over anything that is already there. The destinations stand on
// one side; the other says what arrives there, what stays behind and what is
// left to do.


/** What add-ons left out is known only once they were asked, by the export. */
const withAddOns = (before: Issue[], after: Issue[] | null) => [...before, ...(after ?? []).filter((issue) => issue.path.startsWith("add-on/") &&
  !before.some((known) => known.path === issue.path && known.message === issue.message))];

export function ExportDialog(props: { dir: string; targets: TargetChoice[]; kind?: string; dirty: boolean; doc?: Doc | null; onJump?: (path: string) => void; onClose: () => void }) {
  const { text, number, locale } = useText();
  const firstUsable = props.targets.find((t) => t.home && t.usable) ?? props.targets.find((t) => t.usable);
  const [target, setTarget] = useState(firstUsable?.id ?? "");
  const [issues, setIssues] = useState<Issue[] | null>(null);
  const [result, setResult] = useState<ExportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [folder, setFolder] = useState(false);
  const [dest, setDest] = useState("");
  const [browser, setBrowser] = useState(true);
  const [copied, setCopied] = useState(false);
  const chosen = props.targets.find((choice) => choice.id === target);
  const about = (choice: TargetChoice) => props.kind === "plugin" ? text("export.aboutPlugin") :
    props.kind === "theme" && choice.id === "wordpress" ? text("export.aboutTheme") :
    locale === "fr" && exportFrench[choice.description] || choice.description;
  const detail = useRef<HTMLElement>(null);
  const blocked = issues?.some((issue) => issue.blocking) ?? false;

  useEffect(() => { void shell().then((current) => setBrowser(current.browser), () => {}); }, []);

  useEffect(() => {
    setIssues(null);
    setCopied(false);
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
      detail.current?.closest(".studio-tool-body")?.scrollTo({ top: 0 });
    }
  }

  async function openFolder() {
    if (!result?.folder) return;
    try {
      if (browser) {
        await navigator.clipboard.writeText(result.folder);
        setCopied(true);
      } else {
        await Desktop.OpenExportFolder(props.dir, result.folder);
      }
    } catch (error) {
      setError(errorMessage(error));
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

  const saveAs = <div className="export-how">
    <fieldset aria-label={text("export.format")}>
      <label>
        <input type="radio" name="export-as" checked={!folder} onChange={() => setFolder(false)} /> {text("export.zip")}
      </label>
      <label>
        <input type="radio" name="export-as" checked={folder} onChange={() => setFolder(true)} /> {text("export.folder")}
      </label>
    </fieldset>
    <span className="export-where" title={dest || undefined}>
      <small>{text("export.into")}</small>{" "}
      {dest ? <code>{dest}</code> : <span>{text("export.defaultFolder")}</span>}
    </span>
    <button type="button" className="link" onClick={choose}>{text("wizard.chooseFolder")}</button>
    {dest && <button type="button" className="link" onClick={() => setDest("")}>{text("export.useDefault")}</button>}
  </div>;

  return (
    <ToolDialog title={text("export.title")} hint={text("export.hint")} icon="export" size="gallery" stable className="export-dialog"
      onClose={props.onClose} status={saveAs} actions={<>
      <button type="button" onClick={props.onClose}>{text(result ? "common.done" : "common.cancel")}</button>
      <button className="primary" disabled={!target || busy || issues === null || blocked} onClick={run}>
      {text(busy ? "export.working" : "export.go")}
    </button>
  </>}>
      <fieldset className="export-targets">
        <legend>{text("export.where")}</legend>
        {props.targets.map((t) => (
          <label key={t.id} data-usable={t.usable || undefined}>
            <input type="radio" name="target" checked={target === t.id} disabled={!t.usable} onChange={() => setTarget(t.id)} />
            <CmsLogo id={t.id} />
            <span>
              <strong>{t.name}</strong>
              <small>{exportScope(t, props.kind, text)}</small>
              {t.home && <small className="export-home">{text("project.homeCMS")}</small>}
            </span>
          </label>
        ))}
      </fieldset>

      <section className="export-detail" ref={detail} aria-label={chosen?.name}>
        {props.dirty && <p className="banner warn">{text("export.waitSave")}</p>}
        {error && <p className="banner error" role="alert">{error}</p>}
        {result && <section className="export-ready" aria-label={text("export.ready")}>
          <h3><Icon name="tick" size={18} />{text("export.ready")}</h3>
          <ul>
            {result.artifacts?.map((a) => {
              const cut = Math.max(a.path.lastIndexOf("/"), a.path.lastIndexOf("\\")) + 1;
              return <li key={a.path}>
                <strong>{text(a.kind === "theme" ? "export.fileTheme" : a.kind === "content" ? "export.fileContent" :
                  a.kind === "site" ? "export.fileSite" : "export.filePlugin")}</strong>
                <code title={a.path}><span>{a.path.slice(0, cut)}</span><b>{a.path.slice(cut)}</b></code>
                <small>{text("export.kb", { size: number.format(Math.ceil(a.bytes / 1024)) })}</small>
              </li>;
            })}
          </ul>
          {result.folder && <div className="export-folder">
            <code>{result.folder}</code>
            <button type="button" onClick={() => void openFolder()}>
              {text(browser ? "export.copyFolder" : "export.openFolder")}
            </button>
            {copied && <span role="status">{text("export.copiedFolder")}</span>}
          </div>}
          <h4>{text("export.next")}</h4>
          <ol>
            {[...new Set(result.artifacts?.map((artifact) => artifact.kind))].map((kind) =>
              <li key={kind}>{text(kind === "theme" ? "export.nextTheme" : kind === "content" ? "export.nextContent" :
                kind === "site" ? "export.nextSite" : "export.nextPlugin")}</li>
            )}
          </ol>
        </section>}
        {chosen && <>
          <header>
            <h3>{chosen.name}</h3>
            <p>{about(chosen)}</p>
          </header>
          {props.doc && <section className="export-arrives">
            <h4>{chosen.id === "html" ? text("export.arrivesFiles") : text("export.arrives", { cms: chosen.name })}</h4>
            <ul>
              {exportArrivals(chosen, props.kind, props.doc).map(({ part, state, addon, note }) => <li key={part} data-state={state}>
                <span>{text(part)}{note && <small>{text(note, { cms: chosen.name })}</small>}</span>
                <b>{state === "addon" ? text("export.stateAddon", { name: addon ?? "" }) : text(state === "in" ? "export.stateIn" :
                  state === "out" ? "export.stateOut" : state === "live" ? "export.stateLive" : "export.stateNoLive")}</b>
              </li>)}
            </ul>
          </section>}
        </>}
        {issues && <ExportIssueReport doc={props.doc} target={chosen} issues={result ? withAddOns(issues, result.issues) : issues} onJump={props.onJump} />}
        {props.doc && <CapabilityMatrix doc={props.doc} targets={props.targets} />}
      </section>
    </ToolDialog>
  );
}

export default ExportDialog;
