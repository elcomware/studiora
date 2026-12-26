import { allowsInlineList } from "./listLayout";
import { hasListItemDetails } from "./listItemDetails";
import { gridSizeOf } from "./gridShape";
import type { DNode, Doc } from "./doc";
import { galleryLayouts } from "./galleryModel";

export type CapabilityEntry = { feature: string; support: string; note?: string; companion?: string };
type CapabilityTarget = { id: string; name: string; usable: boolean; targetVersion?: string; capabilities?: readonly CapabilityEntry[] | null };

function configured(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(configured);
  if (value && typeof value === "object") return Object.values(value).some(configured);
  if (typeof value === "string") return value.trim() !== "";
  return typeof value === "number" || value === true;
}

export function authoredFeatures(doc: Doc): Set<string> {
  const result = new Set<string>();
  for (const [key, value] of Object.entries(doc.site ?? {})) {
    if (configured(value)) result.add("site." + key);
  }
  for (const [key, value] of Object.entries(doc.tokens)) {
    if (configured(value)) result.add("tokens." + key);
  }
  const styles = (props: DNode["props"]) => {
    for (const [key, value] of Object.entries(props ?? {})) {
      if (!configured(value)) continue;
      if (key === "anchor" || key === "filterLabels") result.add("node.common." + key);
      result.add("style." + key.split("@")[0]);
    }
  };
  styles(doc.tokens.body);
  for (const props of Object.values(doc.tokens.elements ?? {})) styles(props);
  const visit = (node: DNode) => {
    result.add("node." + node.type);
    if (allowsInlineList(node) && node.props?.listInlineSeparator) result.add("element.inlineList");
    else if (node.type === "list" && node.props?.listColumns && !(node.props?.ordered === "true" && node.props?.listSteps)) result.add("element.listColumns");
    if (node.type === "list-item" && node.children?.length) result.add("element.nestedList");
    if (hasListItemDetails(node)) result.add("element.richListItem");
    if (node.type === "list" && (node.props?.visitorSearch || node.props?.visitorCategories || node.props?.visitorInitials || node.props?.visitorBatch)) {
      result.add("element.visitorList");
    }
    if (gridSizeOf(node)) result.add("container.grid");
    if (node.type === "group" && node.props?.backgroundMode) result.add("container.background");
    if (node.type === "group" && node.props?.filterCards) result.add("container.filter");
    if (node.type === "group" && node.props?.photoViewer) result.add("container.photoViewer");
    if ((node.type === "separator" && node.props?.dividerKind) || (node.type === "spacer" && node.props?.dividerSpecimen === "true")) {
      result.add("element.dividerGallery");
    }
    if (node.type === "group" && node.props?.sectionCategory === "gallery" && node.props.sectionFrame &&
      galleryLayouts.some(layout => layout === node.props?.galleryLayout)) {
      result.add("section.gallery");
    }
    styles(node.props);
    for (const child of node.children ?? []) visit(child);
  };
  for (const page of [...doc.pages ?? [], ...doc.templates ?? [], ...doc.parts ?? []]) {
    for (const node of page.nodes ?? []) visit(node);
  }
  return result;
}

export function capabilityRows(doc: Doc, choices: readonly CapabilityTarget[], usedOnly: boolean) {
  const targets = choices.filter((target) => target.usable);
  const keys = new Set(targets.flatMap((target) => (target.capabilities ?? []).map((cap) => cap.feature)));
  const used = usedOnly ? authoredFeatures(doc) : undefined;
  const rows = [...keys].filter((feature) => !used || used.has(feature)).map((feature) => ({
    feature,
    cells: targets.map((target) => target.capabilities?.find((cap) => cap.feature === feature)),
  }));
  return { targets, rows };
}

export type CapabilityAdvisory = {
  target: string;
  support: "emulated" | "companion" | "none";
  note?: string;
  companion?: string;
};

export function advisoryFor(home: Pick<CapabilityTarget, "name" | "capabilities"> | undefined,
  feature: string): CapabilityAdvisory | undefined {
  const cap = home?.capabilities?.find((entry) => entry.feature === feature);
  if (!home || !cap || (cap.support !== "emulated" && cap.support !== "companion" && cap.support !== "none")) return;
  return { target: home.name, support: cap.support, note: cap.note, companion: cap.companion };
}
