import { lazy, Suspense, useCallback, useState } from "react";
import type { Workspace } from "../api";
import { useText } from "../i18n/InterfaceLanguage";
import { LiveButtons } from "./FileMenu";
import { usePrefs } from "../prefs";
import { projectPanels, sellingProduct, useAddOnExtras, type ExtraPanel } from "./addOnExtras";
import { Icon } from "./icons";
import type { PaidAnchor } from "./PaidTip";
import { useLive, type LiveProblem } from "./live";

const ExportDialog = lazy(() => import("./ExportDialog"));
const LiveStatusDialogs = lazy(() => import("./LiveStatusDialogs"));
const ProjectPanel = lazy(() => import("./ProjectPanel"));
const PaidTip = lazy(() => import("./PaidTip"));
const PlansInStudio = lazy(() => import("./PlansInStudio"));

// PluginStudio: plugins are code, edited in the user's editor; Studio runs
// and exports them.
export default function PluginStudio(props: { ws: Workspace; onBack: () => void }) {
  const { text, locale } = useText();
  const { ws } = props;
  const { known, panels } = useAddOnExtras(), { showPaid } = usePrefs();
  const own = projectPanels(panels, ws);
  const [panel, setPanel] = useState<ExtraPanel | null>(null);
  const [locked, setLocked] = useState<PaidAnchor | null>(null);
  const [plans, setPlans] = useState(false);
  const closeLocked = useCallback(() => setLocked(null), []), closePlans = useCallback(() => setPlans(false), []);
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
        {own.map((item) => <button key={item.id} onClick={() => setPanel(item)}>{item.name[locale] ?? item.name.en}</button>)}
        {known && !own.length && showPaid && <button aria-haspopup="dialog" onClick={({ currentTarget }) => setLocked({ element: currentTarget, box: currentTarget.getBoundingClientRect() })}>
          <Icon name="lock" size={13} /> {text("file.sell")}
        </button>}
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
      <Suspense fallback={null}>
        {panel && <ProjectPanel panel={panel} ws={ws} onClose={() => setPanel(null)} />}
        {locked && <PaidTip thing={{ name: text("file.sell"), product: sellingProduct }} anchor={locked} onClose={closeLocked}
          onSeePlans={() => { setLocked(null); setPlans(true); }} />}
        {plans && <PlansInStudio onClose={closePlans} />}
      </Suspense>
      {exporting && <Suspense fallback={<p role="status">{text("project.loading")}</p>}>
        <ExportDialog dir={ws.dir} targets={ws.targets ?? []} kind={ws.manifest.kind} dirty={false} onClose={() => setExporting(false)} />
      </Suspense>}
    </div>
  );
}
