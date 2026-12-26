import type { Issue, TargetChoice } from "../api";
import { useText } from "../i18n/InterfaceLanguage";
import { capabilityLabel } from "./CapabilityMatrix";
import { spec, type Doc } from "./doc";
import { buildExportReport, type ReportEntry } from "./exportReport";
import { exportInFrench } from "./exportFrench";
import { unfinishedMediaMessage } from "./unfinishedMedia";

export function ExportIssueReport({ doc, target, issues, onJump }: {
  doc?: Doc | null; target?: TargetChoice; issues: Issue[]; onJump?: (path: string) => void;
}) {
  const { text, caption, locale } = useText();
  const report = buildExportReport(doc, target?.capabilities ?? [], issues);
  const label = (key: string) => capabilityLabel(key, text, caption, locale);
  const locationName = (location: ReportEntry["locations"][number]) =>
    location.owner
      ? location.node ? `${location.owner} · ${caption(spec(location.node)?.label ?? location.node)}` : location.owner
      : location.path.startsWith("assets/") ? location.path.slice(7) : /^(site|tokens)\.[a-z]/.test(location.path) ? label(location.path) : location.path;

  const rows = (entries: ReportEntry[]) => <ul className="export-report-entries">
    {entries.map(({ issue, locations }) => {
      const message = issue.code === "section-sample-copy" ? "export.sectionSample" : issue.code === "asset-in-theme" ? "export.themeFiles" :
        issue.code && unfinishedMediaMessage[issue.code];
      const visibleLocations = locations.filter(({ path }) => !path.startsWith("target:"));
      return <li key={issue.code || issue.message}>
        <span>{message ? text(message) : locale === "fr" ? exportInFrench(issue.message) : issue.message}</span>
        {visibleLocations.length > 0 && <ul className="export-report-locations">
          {visibleLocations.map((location) => <li key={location.path}>
            {location.canJump && onJump
              ? <button type="button" className="link" onClick={() => onJump(location.path)}>{locationName(location)}</button>
              : <span>{locationName(location)}</span>}
          </li>)}
        </ul>}
      </li>;
    })}
  </ul>;

  return <section className="export-report" aria-label={text("export.report")}>
    {issues.some((issue) => issue.blocking) && <p className="banner warn" role="status">{text(
      issues.some((issue) => issue.blocking && issue.code === "section-sample-copy") ? "export.finishSample" : "export.finishMedia"
    )}</p>}
    {!issues.length && <p className="export-clear">{text("export.allIncluded")}</p>}
    {report.setup.length > 0 && <section className="export-report-section" data-kind="setup">
      <h4>{text("export.reportSetup")}</h4>{rows(report.setup)}
    </section>}
    {report.omitted.length > 0 && <section className="export-report-section" data-kind="omitted">
      <h4>{text("export.excluded")}</h4>{rows(report.omitted)}
    </section>}
    {report.differs.length > 0 && <section className="export-report-section">
      <h4>{text("export.differs")}</h4>{rows(report.differs)}
    </section>}
    {report.works.length > 0 && <details className="export-report-works">
      <summary>{text("export.reportWorks")}</summary>
      <ul>{report.works.map((feature) => <li key={feature}>{label(feature)}</li>)}</ul>
    </details>}
  </section>;
}
