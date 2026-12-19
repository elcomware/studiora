import * as Writer from "../../bindings/studiora/internal/application/studio/writercheckpoints";
import { useEffect, useRef, useState } from "react";
import { Desktop } from "../api";
import type { DNode } from "./doc";
import { NativeCheckpointDriver, type Words } from "./nativeCheckpointDriver";

type Source = { project?: string; path: string; revision: number; node: DNode };

export function useNativeWriterCheckpoint(source: Source | undefined) {
  const [kept,setKept] = useState(false);
  const state = useRef<{ driver?: NativeCheckpointDriver; pending?: Words; finish?: "apply" | "cancel" }>({});
  useEffect(() => {
    const project = source?.project;
    if (!source || !project) return;
    const writer = state.current;
    let mounted = true;
    let timer: ReturnType<typeof setInterval> | undefined;
    const stop = () => { if (timer !== undefined) clearInterval(timer); };
    void Desktop.Shell().then(async info => {
      if (!mounted || !info.nativeWriter || info.browser) return;
      const driver = new NativeCheckpointDriver({
        begin: () => Writer.Begin(project, source.path, source.revision, source.node as Parameters<typeof Writer.Begin>[3]),
        capture: (session, generation, words) => words.colours?.length
          ? Writer.CaptureColours(session, generation, words.text, words.rich, words.colours)
          : Writer.Capture(session, generation, words.text, words.rich),
        list: async () => (await Writer.List(project)) ?? [],
        discard: (session, generation) => Writer.Discard(project, session, generation),
        finishApplied: (session, generation) => Writer.FinishApplied(project, session, generation),
      });
      await driver.prepare();
      writer.driver = driver;
      if (writer.pending) driver.edit(writer.pending, performance.now());
      if (writer.finish) driver[writer.finish](performance.now());
      if (!mounted && !writer.finish) return;
      const tick = () => void driver.pump(performance.now()).then(() => {
        if (mounted) setKept(driver.kept);
        if (driver.settled) stop();
      });
      timer = setInterval(tick, 250);
      tick();
    }).catch(() => {
      // An unsaved source node isn't eligible for this checkpoint; the
      // existing graceful close behavior remains for that draft.
    });
    return () => {
      mounted = false;
      // Explicit Apply waits for a native proof even after this modal
      // closes. An unexpected unmount never erases a saved checkpoint.
      if (!writer.finish) stop();
    };
  }, [source?.project, source?.path, source?.revision, source?.node]);

  return {
    kept,
    edit: (value: Words) => {
      setKept(false);
      state.current.pending = value;
      state.current.driver?.edit(value, performance.now());
    },
    finish: (mode: "apply" | "cancel") => {
      state.current.finish = mode;
      const driver = state.current.driver;
      if (driver) {
        driver[mode](performance.now());
        void driver.pump(performance.now());
      }
    },
  };
}
