import { useText } from "../i18n/InterfaceLanguage";
import { ToolDialog } from "./ToolDialog";
import type { Live, LiveProblem } from "./live";

export default function LiveStatusDialogs({ live, problem, onDismiss }: {
  live: Live; problem: LiveProblem | null; onDismiss: () => void;
}) {
  return <>
    {problem && <LiveErrorPanel problem={problem} onDismiss={onDismiss} />}
    <LivePreparationDialog live={live} />
  </>;
}

function LiveErrorPanel(props: { problem: LiveProblem; onDismiss: () => void }) {
  const { text } = useText();
  const runtime = props.problem.code === "runtime-required";
  // The runtime says so when a download failed or stopped.
  const offline = props.problem.details.includes("internet connection");
  const options = props.problem.tools ?? [];
  const tools = options.length > 1
    ? text("live.toolAlternatives", { first: options.slice(0, -1).join(", "), last: options[options.length - 1] })
    : options[0];
  return (
    <div className="banner error strip live-panel" role="alert">
      <div className="live-panel-head">
        <strong>{text(runtime ? "live.setupTitle" : "live.error")}</strong>
        <button className="link" onClick={props.onDismiss}>{text("live.dismiss")}</button>
      </div>
      <p>{text(runtime ? "live.setupExplanation" : offline ? "live.offlineExplanation" : "live.failedExplanation")}</p>
      <p>{text(runtime ? "live.setupNext" : offline ? "live.offlineNext" : "live.failedNext")}</p>
      {tools && <p>{text("live.supportedTools", { tools })}</p>}
      {props.problem.details && (
        <details>
          <summary>{text("live.technicalDetails")}</summary>
          <pre>{props.problem.details}</pre>
        </details>
      )}
    </div>
  );
}

function LivePreparationDialog({ live }: { live: Live }) {
  const { text, number } = useText();
  if (!live.preparation) return null;
  const bytes = live.preparation.approximateBytes;
  return <ToolDialog title={text("live.downloadTitle")} size="compact" onClose={live.dismissPreparation}
    actions={<>
      <button type="button" onClick={live.dismissPreparation}>{text("live.later")}</button>
      <button type="button" className="primary" onClick={() => { void live.confirmPreparation(); }}>
        {text("live.downloadNow")}
      </button>
    </>}>
    <p>{text("live.downloadExplanation")}</p>
    <p>{bytes && bytes > 0
      ? text("live.downloadSize", { size: number.format(Math.max(1, Math.round(bytes / 1_000_000))) })
      : text("live.downloadUnknown")}</p>
  </ToolDialog>;
}
