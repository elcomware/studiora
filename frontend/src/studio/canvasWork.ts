export type Work<Input> = {
  submit: (input: Input) => void;
  close: () => void;
};

// Keep one render in flight and only the latest pending draft. A slow old
// response never overwrites a newer edit or the page the editor just opened.
export function latestWork<Input, Output>(
  run: (input: Input, signal: AbortSignal) => Promise<Output>,
  commit: (output: Output, input: Input) => void,
  fail: (error: unknown) => void,
): Work<Input> {
  const abort = new AbortController();
  let sequence = 0;
  let running = false;
  let pending: { sequence: number; input: Input } | undefined;

  const drain = async () => {
    running = true;
    try {
      while (pending && !abort.signal.aborted) {
        const job = pending;
        pending = undefined;
        try {
          const result = await run(job.input, abort.signal);
          if (job.sequence === sequence && !abort.signal.aborted) commit(result, job.input);
        } catch (error) {
          if (job.sequence === sequence && !abort.signal.aborted) fail(error);
        }
      }
    } finally {
      running = false;
    }
  };
  return {
    submit(input) {
      if (abort.signal.aborted) return;
      pending = { sequence: ++sequence, input };
      if (!running) void drain();
    },
    close() {
      pending = undefined;
      abort.abort();
    },
  };
}
