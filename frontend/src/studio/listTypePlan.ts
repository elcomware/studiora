import type { DNode } from "./doc";

export type ListKind = "bullets" | "numbers";
export type ListTypeRange = { first: number; last: number; picked: number; kind: ListKind };
export type ListTypeRefusal = "invalid-range" | "same-type" | "sample" | "unrepresentable-start";
export type ListTypePlan =
  | { ok: true; sections: DNode[]; selection: [number, number] }
  | { ok: false; reason: ListTypeRefusal };

const isRepresentable = (ordinal: number) => Number.isInteger(ordinal) && ordinal >= 1 && ordinal <= 999999;

// Pure: whole entries and inner lists remain the original immutable nodes.
// Apply the plan through one document transaction, not one edit per section.
export function planListTypeChange(list: DNode, range: ListTypeRange): ListTypePlan {
  const items = list.children ?? [];
  const { first, last, picked, kind } = range;
  if (list.type !== "list" || items.some(item => item.type !== "list-item") ||
      !Number.isInteger(first) || !Number.isInteger(last) || first < 0 || last < first || last >= items.length ||
      (kind !== "bullets" && kind !== "numbers")) return { ok: false, reason: "invalid-range" };
  const wasOrdered = list.props?.ordered === "true";
  const wantsOrdered = kind === "numbers";
  if (wasOrdered === wantsOrdered) return { ok: false, reason: "same-type" };
  const pickedIndex = Number.isInteger(picked) && picked >= first && picked <= last ? picked - first : 0;
  if (first === 0 && last === items.length - 1) {
    const props = { ...list.props };
    if (wantsOrdered) props.ordered = "true";
    else delete props.ordered;
    return { ok: true, sections: [{ ...list, props }], selection: [0, pickedIndex] };
  }
  if (items.some(item => item.props?.sectionSample === "true")) return { ok: false, reason: "sample" };

  const reverse = list.props?.reversed === "true";
  const explicit = list.props?.start ?? "";
  if (wasOrdered && explicit && !/^[1-9][0-9]{0,5}$/.test(explicit)) {
    return { ok: false, reason: "unrepresentable-start" };
  }
  const originalStart = explicit ? Number(explicit) : reverse ? items.length : 1;
  const sections: DNode[] = [];
  const append = (from: number, until: number, converted: boolean) => {
    if (from === until) return true;
    const props = { ...list.props };
    if (sections.length) delete props.anchor;
    const count = until - from;
    if (converted) {
      if (wantsOrdered) props.ordered = "true";
      else delete props.ordered;
      delete props.start;
      delete props.reversed;
      delete props.numberStyle;
    } else if (wasOrdered) {
      const ordinal = originalStart + (reverse ? -from : from);
      if (!isRepresentable(ordinal)) return false;
      const naturalStart = reverse ? count : 1;
      if (explicit || ordinal !== naturalStart) props.start = String(ordinal);
      else delete props.start;
    }
    sections.push({ ...list, props, children: items.slice(from, until) });
    return true;
  };
  if (!append(0, first, false)) return { ok: false, reason: "unrepresentable-start" };
  const selectedSection = sections.length;
  append(first, last + 1, true);
  if (!append(last + 1, items.length, false)) return { ok: false, reason: "unrepresentable-start" };
  return { ok: true, sections, selection: [selectedSection, pickedIndex] };
}
