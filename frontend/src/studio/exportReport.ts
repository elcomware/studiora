import { authoredFeatures, type CapabilityEntry } from "./capabilities";
import { getNode, type Doc } from "./doc";

export type ReportIssue = { path: string; message: string; code?: string; blocking?: boolean; disposition?: string };
type Location = { path: string; owner?: string; node?: string; canJump: boolean };
export type ReportEntry = { issue: ReportIssue; count: number; locations: Location[] };

function locationOf(doc: Doc | null | undefined, path: string): Location {
  if (!doc) return { path, canJump: false };
  const [owner] = path.split("/");
  const [kind, id] = owner.split(":", 2);
  const page = kind === "page" ? doc.pages?.find((candidate) => candidate.id === id) : undefined;
  const part = kind === "part" ? doc.parts?.find((candidate) => candidate.id === id) : undefined;
  const template = kind === "template" ? doc.templates?.find((candidate) => candidate.id === id) : undefined;
  const exactPath = path.replace(/(\/\d+)\.[\w@-]+$/, "$1");
  const node = exactPath.includes("/") ? getNode(doc, exactPath)?.type : undefined;
  const title = page?.title ?? part?.name ?? template?.name;
  return { path: exactPath, owner: title, node, canJump: !!(page || node && (part || template)) };
}

function issueFeature(location: Location): string {
  return location.node ? "node." + location.node : location.path;
}

export function buildExportReport(doc: Doc | null | undefined, capabilities: readonly CapabilityEntry[], issues: readonly ReportIssue[]) {
  const byFeature = new Map(capabilities.map((capability) => [capability.feature, capability]));
  const setup = new Map<string, ReportEntry>();
  const differs = new Map<string, ReportEntry>();
  const omitted = new Map<string, ReportEntry>();
  const affected = new Set<string>();
  let omittedOwner = false;
  for (const issue of issues) {
    const location = locationOf(doc, issue.path);
    const feature = issueFeature(location);
    affected.add(feature);
    // What arrives in another shape is neither missing nor a task.
    const isDifferent = !issue.blocking && issue.disposition === "fallback";
    const isOmitted = !issue.blocking && !isDifferent && (issue.disposition === "omitted" ||
      byFeature.get(feature)?.support === "none");
    if (isOmitted && location.owner && !location.node && !location.path.includes("/")) omittedOwner = true;
    const bucket = isDifferent ? differs : isOmitted ? omitted : setup;
    const key = issue.code || issue.message;
    const entry = bucket.get(key) ?? { issue, count: 0, locations: [] };
    if (!entry.locations.some((item) => item.path === location.path)) {
      entry.count++;
      entry.locations.push(location);
      if (issue.blocking) entry.issue = issue;
    }
    bucket.set(key, entry);
  }
  const authored = doc ? authoredFeatures(doc) : new Set<string>();
  const works = capabilities.filter((cap) => cap.support === "native" && authored.has(cap.feature) &&
    !(omittedOwner && cap.feature.startsWith("node.")) &&
    ![...affected].some((feature) => feature === cap.feature || feature.startsWith(cap.feature + ".")))
    .map((cap) => cap.feature);
  const orderedSetup = [...setup.values()].sort((a, b) => Number(!!b.issue.blocking) - Number(!!a.issue.blocking));
  return { setup: orderedSetup, differs: [...differs.values()], omitted: [...omitted.values()], works };
}
