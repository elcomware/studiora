import { Desktop, fromDoc, toDoc, type Issue } from "../api";
import type { GapInsertion } from "./sectionGap";
import type { Doc } from "./doc";
import { snapshotKey } from "./useAutosave";

type Receipt<Issue> = {
  saved: boolean;
  design?: Doc | null;
  conflict?: boolean;
  liveError?: string;
  issues?: Issue[];
};
type TrayIO<Issue> = {
  current: () => Doc | null;
  write: (proposal: Doc) => Promise<Receipt<Issue>>;
  read: () => Promise<Doc | null>;
};
export type TrayCommitOutcome<Issue> =
  | { kind: "committed"; doc: Doc; liveError?: string }
  | { kind: "changed" }
  | { kind: "conflict" }
  | { kind: "rejected"; issues: Issue[] }
  | { kind: "unverified" };

// Parking/restoring is explicit and must not consume a durable entry merely
// because a request was sent. The caller serializes this against autosave and
// only applies a committed receipt; this helper never edits the live document.
export async function commitTrayPlan<Issue>(
  original: Doc,
  proposal: Doc,
  io: TrayIO<Issue>,
): Promise<TrayCommitOutcome<Issue>> {
  if (io.current() !== original || proposal.revision !== original.revision) return { kind: "changed" };
  // Go omits an empty editor tray; there is no content difference from [].
  const key = (doc: Doc) => snapshotKey(doc.editorTray?.length ? doc : { ...doc, editorTray: undefined });
  const expected = key(proposal);
  const matches = (candidate: Doc | null | undefined): boolean =>
    !!candidate && candidate.revision > original.revision && key(candidate) === expected;

  let response: Receipt<Issue> | undefined;
  try { response = await io.write(proposal); }
  catch { /* The write may have succeeded without its acknowledgement. */ }
  if (io.current() !== original) return { kind: "changed" };
  if (response?.conflict) return { kind: "conflict" };
  if (response && !response.saved) return { kind: "rejected", issues: response.issues ?? [] };
  if (response?.saved && response.design && matches(response.design)) return { kind: "committed", doc: response.design, liveError: response.liveError };

  let stored: Doc | null = null;
  try { stored = await io.read(); }
  catch { /* A failed read cannot prove durability. */ }
  if (io.current() !== original) return { kind: "changed" };
  if (stored && matches(stored)) return { kind: "committed", doc: stored, liveError: response?.liveError };
  if (stored && stored.revision > original.revision) return { kind: "conflict" };
  return { kind: "unverified" };
}

export type SectionWrite = Doc | { itemId: string; gap: GapInsertion };
export type SectionWriteStatus = "save-first" | TrayCommitOutcome<Issue>["kind"];

export async function writeSection(dir: string, original: Doc, proposal: SectionWrite, current: () => Doc | null):
  Promise<TrayCommitOutcome<Issue> & { path?: string; hold?: true }> {
  const adapt = (receipt: Awaited<ReturnType<typeof Desktop.SaveDesign>>) => {
    return { ...receipt, design: toDoc(receipt.design), issues: receipt.issues ?? undefined };
  };
  if (!("itemId" in proposal)) {
    return commitTrayPlan(original, proposal, {
      current,
      write: async draft => adapt(await Desktop.SaveDesign(dir, fromDoc(draft))),
      read: async () => toDoc((await Desktop.LoadWorkspace(dir)).design),
    });
  }
  const uncertain = { kind: "unverified", hold: true } as const;
  const { gap, itemId } = proposal;
  if (current() !== original || !gap.valid(original)) return { kind: "changed" };
  try {
    const receipt = adapt(await Desktop.CommitLibrarySectionAtGap(dir, itemId, gap.pageId, gap.index, original.revision));
    if (current() !== original) return uncertain;
    if (receipt.conflict) return { kind: "conflict" };
    if (!receipt.saved) return { kind: "rejected", issues: receipt.issues ?? [] };
    const stored = receipt.design;
    if (!stored || stored.revision !== original.revision + 1 || stored.schema < original.schema) return uncertain;
    const section = stored.pages?.find(p => p.id === gap.pageId)?.nodes?.[gap.index];
    const allowed = section && gap.plan(original, section);
    if (!allowed || snapshotKey({ ...allowed.doc, schema: stored.schema }) !== snapshotKey(stored))
      return uncertain;
    return { kind: "committed", doc: stored, path: allowed.path, liveError: receipt.liveError };
  } catch { return uncertain; }
}
