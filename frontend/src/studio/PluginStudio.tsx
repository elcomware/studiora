import { lazy, Suspense, useState } from "react";
import type { Workspace } from "../api";
import { useText } from "../i18n/InterfaceLanguage";
import { LiveButtons } from "./FileMenu";
import { useLive, type LiveProblem } from "./live";

const ExportDialog = lazy(() => import("./ExportDialog"));
const LiveStatusDialogs = lazy(() => import("./LiveStatusDialogs"));

// PluginStudio: plugins are code, edited in the user's editor; Studio runs
// and exports them.
export default function PluginStudio(props: { ws: Workspace; onBack: () => void }) {
  const { text } = useText();
  const { ws } = props;
  const [exporting, setExporting] = useState(false);
  const [liveError, setLiveError] = useState<LiveProblem | null>(null);
  const live = useLive(ws.dir, setLiveError);
  const home = ws.targets?.find((t) => t.home);
  return (
    <div className="studio plugin">
      <header className="quickbar">
        <button className="back" onClick={props.onBack} title={text("studio.backTip")}>{text("studio.back")}</button>
        <strong>{ws.manifest.name}</strong>
        <span className="badge">{text("studio.pluginBadge", { cms: home?.name ?? ws.manifest.target })}</span>
        <div className="grow" />
        {home?.live && <LiveButtons live={live} cms={home.name} />}
        <button className="primary" onClick={() => setExporting(true)}>
          {text("export.title")}
        </button>
      </header>
      {(liveError || live.preparation) && <Suspense fallback={null}>
          <LiveStatusDialogs live={live} problem={liveError} onDismiss={() => setLiveError(null)} />
        </Suspense>}
      <main className="plugin-body">
        <h1>{text("studio.plugin")}</h1>
        <p>{text("studio.pluginHelp", { path: ws.dir + "/plugin", cms: home?.name ?? "CMS" })}</p>
        <p className="muted">{text("studio.pluginRoadmap")}</p>
      </main>
      {exporting && <Suspense fallback={<p role="status">{text("project.loading")}</p>}>
        <ExportDialog dir={ws.dir} targets={ws.targets ?? []} kind={ws.manifest.kind} dirty={false} onClose={() => setExporting(false)} />
      </Suspense>}
    </div>
  );
}
