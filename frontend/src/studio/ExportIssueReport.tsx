import type { Issue, TargetChoice } from "../api";
import { useText } from "../i18n/InterfaceLanguage";
import { capabilityLabel } from "./CapabilityMatrix";
import { spec, type Doc } from "./doc";
import { buildExportReport, type ReportEntry } from "./exportReport";
import { unfinishedMediaMessage } from "./unfinishedMedia";

export function ExportIssueReport({ doc, target, issues, onJump }: {
  doc?: Doc | null; target?: TargetChoice; issues: Issue[]; onJump?: (path: string) => void;
}) {
  const { text, number, caption, locale } = useText();
  const report = buildExportReport(doc, target?.capabilities ?? [], issues);
  const label = (key: string) => capabilityLabel(key, text, caption, locale);
  const locationName = (location: ReportEntry["locations"][number]) =>
    location.owner
      ? location.node ? `${location.owner} · ${caption(spec(location.node)?.label ?? location.node)}` : location.owner
      : /^(site|tokens)\.[a-z]/.test(location.path) ? label(location.path) : location.path;

  const rows = (entries: ReportEntry[]) => <ul className="export-report-entries">
    {entries.map(({ issue, count, locations }) => {
      const message = issue.code === "section-sample-copy" ? "export.sectionSample" : issue.code && unfinishedMediaMessage[issue.code];
      const richNote = locale === "fr" && (issue.code === "rich-list-native-content"
        ? "Les détails sont modifiables dans les blocs de liste importés. Pour ajouter un nouvel élément enrichi, utilisez Studiora."
        : issue.code === "rich-list-theme-only" ? "Le thème Drupal n’installe pas cet élément de liste ni ses détails." : "");
      const visibleLocations = locations.filter(({ path }) => !path.startsWith("target:"));
      return <li key={issue.code || issue.message}>
        <span>{richNote || (message ? text(message) : issue.message)}</span>
        {count > 1 && <small className="muted"> {text("export.reportCount", { count: number.format(count) })}</small>}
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
    {issues.some((issue) => issue.blocking) && <p className="banner warn small" role="status">{text(
      issues.some((issue) => issue.blocking && issue.code === "section-sample-copy") ? "export.finishSample" : "export.finishMedia"
    )}</p>}
    {!issues.length && <p className="banner ok small">{text("export.allIncluded")}</p>}
    {report.works.length > 0 && <details className="export-report-works">
      <summary>{text("export.reportWorks")}</summary>
      <ul>{report.works.map((feature) => <li key={feature}>{label(feature)}</li>)}</ul>
    </details>}
    {report.setup.length > 0 && <section className="export-report-section">
      <h3>{text("export.reportSetup")}</h3>{rows(report.setup)}
    </section>}
    {report.omitted.length > 0 && <section className="export-report-section">
      <h3>{text("export.excluded")}</h3>{rows(report.omitted)}
    </section>}
  </section>;
}
