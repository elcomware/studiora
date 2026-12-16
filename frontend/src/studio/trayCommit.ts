import type { Doc } from "./doc";
import { snapshotKey } from "./useAutosave";

type Receipt<Issue> = {
  saved: boolean;
  design?: Doc | null;
  conflict?: boolean;
  issues?: Issue[];
};
type TrayIO<Issue> = {
  current: () => Doc | null;
  write: (proposal: Doc) => Promise<Receipt<Issue>>;
  read: () => Promise<Doc | null>;
};
export type TrayCommitOutcome<Issue> =
  | { kind: "committed"; doc: Doc }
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
  if (response?.saved && response.design && matches(response.design)) return { kind: "committed", doc: response.design };

  let stored: Doc | null = null;
  try { stored = await io.read(); }
  catch { /* A failed read cannot prove durability. */ }
  if (io.current() !== original) return { kind: "changed" };
  if (stored && matches(stored)) return { kind: "committed", doc: stored };
  if (stored && stored.revision > original.revision) return { kind: "conflict" };
  return { kind: "unverified" };
}
