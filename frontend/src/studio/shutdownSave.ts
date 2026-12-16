import type { SaveState } from "./useAutosave";

type ShutdownClock = {
  now: () => number;
  sleep: (ms: number) => Promise<unknown>;
};
const monotonicClock: ShutdownClock = {
  now: () => performance.now(),
  sleep: (ms) => new Promise<void>(resolve => setTimeout(resolve, ms)),
};

// A fresh OS shutdown can give autosave a short opportunity, but this
// helper never grants exit. The caller still requires a saved or durable
// draft. A superseded interactive close has already tried its write.
export async function giveShutdownSaveOpportunity(
  read: () => { state: SaveState; failureSerial: number },
  request: () => void,
  alreadyClosing: boolean,
  clock = monotonicClock,
): Promise<void> {
  const initial = read();
  if (alreadyClosing || (initial.state !== "dirty" && initial.state !== "saving")) return;
  const deadline = clock.now() + 350;
  if (initial.state === "dirty") request();
  for (;;) {
    const { state, failureSerial } = read();
    if (failureSerial !== initial.failureSerial || (state !== "dirty" && state !== "saving")) return;
    const remaining = deadline - clock.now();
    if (remaining <= 0) return;
    await clock.sleep(Math.min(remaining, 25));
  }
}
