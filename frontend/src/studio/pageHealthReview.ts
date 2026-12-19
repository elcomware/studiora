import { ungroupBlock } from "./blockGrouping";
import { formatPath, getNode, parsePath, type Doc } from "./doc";

type Review = Readonly<{ source: Doc; path: string; draft: Doc; caution: "may-reflow" }>;

// A candidate for review, not an assurance of visual equivalence. Moving a
// child to the page boundary can give it new responsive gutters and line breaks.
export function inspectWrapper(doc: Doc, path: string): Review | null {
  const pos = parsePath(path);
  if (pos?.scope !== "page" || pos.indexes.length !== 1 || formatPath(pos) !== path ||
      doc.site?.customCss?.trim() || doc.site?.customJs?.trim()) return null;
  const wrapper = getNode(doc, path);
  if (wrapper?.type !== "group" || wrapper.children?.length !== 1 ||
      Object.entries(wrapper.props ?? {}).some(([key, value]) => value !== "" && !(key === "tag" && value === "div"))) return null;
  const child = wrapper.children[0];
  if (child.type !== "paragraph" || child.children?.length ||
      Object.entries(child.props ?? {}).some(([key, value]) => value !== "" && key !== "text" && key !== "anchor")) return null;
  const candidate = ungroupBlock(doc, path, wrapper);
  return candidate ? { source: doc, path, draft: candidate.doc, caution: "may-reflow" } : null;
}

export function reviewedWrapperChange(live: Doc, review: Review): { doc: Doc; path: string } | null {
  if (live !== review.source) return null;
  const current = inspectWrapper(live, review.path);
  return current ? { doc: current.draft, path: current.path } : null;
}
