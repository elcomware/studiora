import { useCallback, useEffect, useRef, useState } from "react";
import { Desktop, errorMessage, fromDoc, toDoc, type Issue } from "../api";
import type { Doc } from "./doc";

export type SaveState = "saved" | "dirty" | "saving" | "invalid" | "conflict" | "error" | "recovered";

const retryDelays = [2_000, 5_000, 15_000, 30_000];

type SaveOptions = {
  dir: string;
  delay: number;
  docRef: { current: Doc | null };
  commitRevision: (doc: Doc) => void;
  setIssues: (issues: Issue[]) => void;
  setMessage: (message: string) => void;
};

// Compare the submitted design to the authoritative disk response. Revision
// is the only exception; unrelated edits must never be mistaken for our save.
export function snapshotKey({ revision: _revision, ...doc }: Doc): string {
  return JSON.stringify(doc, (_key, value: unknown) => {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      const object = value as Record<string, unknown>;
      return Object.fromEntries(Object.keys(object).sort().map((key) => [key, object[key]]));
    }
    return value;
  });
}

// React can still dispatch an edit from the preceding render after the
// save hook has acknowledged a newer disk revision. Stage the authored
// content, but keep that acknowledgement so we cannot conflict with ourselves.
// Reload, recovery and explicit conflict choices replace this ref separately.
export function stageEditorDraft(docRef: SaveOptions["docRef"], next: Doc): Doc {
  const saved = docRef.current;
  const draft = saved && saved.revision > next.revision
    ? { ...next, schema: saved.schema, revision: saved.revision }
    : next;
  docRef.current = draft;
  return draft;
}

export function useAutosave(options: SaveOptions) {
  const { dir, delay } = options;
  const latest = useRef(options);
  latest.current = options;
  const [status, setViewStatus] = useState<SaveState>("saved");
  const statusRef = useRef<SaveState>("saved");
  const setStatus = useCallback((next: SaveState) => {
    statusRef.current = next;
    setViewStatus(next);
  }, []);
  const [work, setWork] = useState(0);
  const wake = useCallback(() => setWork((n) => n + 1), []);
  const running = useRef(false);
  const epoch = useRef(0);
  const nextDelay = useRef<number>();
  const failures = useRef(0);
  // A closing editor can offer recovery after a definite failed write,
  // independently of the ordinary background retry budget.
  const failedWriteSerial = useRef(0);

  const reset = useCallback(() => {
    ++epoch.current;
    nextDelay.current = undefined;
    failures.current = 0;
    setStatus("saved");
  }, [setStatus]);

  const holdDraft = useCallback((conflict = false) => {
    ++epoch.current;
    nextDelay.current = undefined;
    failures.current = 0;
    setStatus(conflict ? "conflict" : "recovered");
  }, [setStatus]);

  const edit = useCallback(() => {
    if (statusRef.current === "conflict" || statusRef.current === "recovered") return;
    failures.current = 0;
    if (nextDelay.current !== 0) nextDelay.current = undefined;
    setStatus("dirty");
    wake();
  }, [setStatus, wake]);

  const requestSave = useCallback(() => {
    if (statusRef.current === "saved" || statusRef.current === "conflict") return;
    nextDelay.current = 0;
    failures.current = 0;
    if (!running.current) setStatus("dirty");
    wake();
  }, [setStatus, wake]);

  useEffect(() => () => { ++epoch.current; }, [dir]);

  useEffect(() => {
    if (status !== "dirty" || running.current) return;
    const run = async () => {
      const { docRef, commitRevision, setIssues, setMessage } = latest.current;
      const snapshot = docRef.current;
      if (!snapshot) return;
      const generation = epoch.current;
      const active = () => epoch.current === generation;
      running.current = true;
      nextDelay.current = undefined;
      setStatus("saving");
      const acknowledge = (saved: Doc, liveError?: string) => {
        const current = docRef.current;
        if (!current || !active()) return;
        const changed = current !== snapshot;
        // Advance the disk revision without replacing current node objects or
        // re-rendering the canvas as if it had received another edit.
        const next = { ...current, schema: saved.schema, revision: saved.revision };
        docRef.current = next;
        commitRevision(next);
        setIssues([]);
        setMessage(liveError ? `Saved, but the live site could not be updated: ${liveError}` : "");
        failures.current = 0;
        setStatus(changed ? "dirty" : "saved");
      };
      try {
        const outcome = await Desktop.SaveDesign(dir, fromDoc(snapshot));
        if (!active()) return;
        const saved = outcome.saved && toDoc(outcome.design);
        if (saved) { acknowledge(saved, outcome.liveError); return; }
        if (outcome.conflict) { setStatus("conflict"); return; }
        const newer = docRef.current !== snapshot;
        setIssues(newer ? [] : outcome.issues ?? []);
        setStatus(newer ? "dirty" : "invalid");
      } catch (cause) {
        if (!active()) return;
        // A dropped response can mean the write already succeeded. Look at
        // disk before retrying. A different payload at a different revision
        // is a conflict, even if the user has typed more since submission.
        const disk = await Desktop.LoadWorkspace(dir).then((w) => toDoc(w.design), () => null);
        if (!active()) return;
        if (disk && disk.revision !== snapshot.revision) {
          if (disk.revision > snapshot.revision && snapshotKey(disk) === snapshotKey(snapshot)) acknowledge(disk);
          else setStatus("conflict");
          return;
        }
        const newer = docRef.current !== snapshot;
        ++failedWriteSerial.current;
        const backoff = retryDelays[failures.current++];
        if (newer || nextDelay.current === 0 || backoff !== undefined) {
          if (nextDelay.current !== 0) nextDelay.current = newer ? undefined : backoff;
          setStatus("dirty");
        } else {
          setMessage(errorMessage(cause));
          setStatus("error");
        }
      } finally {
        running.current = false;
        // React may already have rendered "dirty" during the request. Releasing
        // the lock is itself a scheduling event; do not depend on a state change.
        if (active() || statusRef.current === "dirty") wake();
      }
    };
    const timer = setTimeout(() => { void run(); }, nextDelay.current ?? delay);
    return () => clearTimeout(timer);
  }, [delay, dir, status, work, setStatus, wake]);

  return { status, statusRef, failedWriteSerial, edit, reset, holdDraft, requestSave };
}
