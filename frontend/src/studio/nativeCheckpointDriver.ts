import type { WritingValue } from "./TextWriting";

export type Words = WritingValue;
export type Port = {
  begin(): Promise<string>;
  capture(session: string, generation: number, words: Words): Promise<void>;
  list(): Promise<{session: string; generation: number}[]>;
  discard(session: string, generation: number): Promise<void>;
  finishApplied(session: string, generation: number): Promise<void>;
};

const quiet = 2000, maxWait = 10000, retry = 2000, ackInterval = 250, ackLimit = 15000;
type Phase = "writing" | "apply" | "cancel" | "done";
type Pending = { first: number; last: number; value: Words };

// One instance per native writer. The owner supplies a monotonic clock and
// schedules pump calls off the input path. The port rechecks disk on commit.
export class NativeCheckpointDriver {
  #port: Port;
  #phase: Phase = "writing";
  #pending?: Pending;
  #session?: string;
  #opening?: Promise<string>;
  #last = 0;
  #generation = 0;
  #waitUntil = 0;
  #deadline = Infinity;
  #running = false;

  constructor(port: Port) { this.#port = port; }

  // May be called eagerly while the modal's original node is still on disk.
  prepare(): Promise<string> {
    if (this.#session) return Promise.resolve(this.#session);
    this.#opening ??= this.#port.begin().then(token => {
      this.#session = token;
      return token;
    }).finally(() => { this.#opening = undefined; });
    return this.#opening;
  }

  edit(words: Words, at: number) {
    if (this.#phase !== "writing") return;
    this.#pending = { first: this.#pending?.first ?? at, last: at, value: { ...words } };
  }

  apply(at: number) {
    if (this.#phase !== "writing") return;
    this.#phase = "apply";
    this.#waitUntil = 0;
    this.#deadline = at + ackLimit;
  }

  cancel(at: number) {
    if (this.#phase !== "writing") return;
    this.#phase = "cancel";
    this.#pending = undefined;
    this.#waitUntil = 0;
    this.#deadline = at + ackLimit;
  }

  get kept() { return this.#phase === "writing" && this.#last > 0 && !this.#pending && !this.#running; }

  get settled() { return this.#phase === "done"; }

  async pump(at: number): Promise<void> {
    if (this.#running || this.#phase === "done" || at < this.#waitUntil) return;
    if (at >= this.#deadline) {
      // An invalid/conflicted/slow save is not permission to erase a draft.
      this.#phase = "done";
      return;
    }
    const due = this.#phase !== "writing" ||
      (this.#pending && at >= Math.min(this.#pending.last + quiet, this.#pending.first + maxWait));
    if (!due) return;
    if (!this.#session && !this.#opening && !this.#pending) {
      this.#phase = "done";
      return;
    }

    this.#running = true;
    try {
      const session = this.#session ?? await this.prepare();
      if (this.#phase === "cancel") {
        // A failed response may hide a committed write. Discover the exact
        // generation before removing; a stale clear never guesses.
        const entries = await this.#port.list();
        const found = entries.find(entry => entry.session === session);
        await this.#port.discard(session, found?.generation ?? 0);
        this.#phase = "done";
        return;
      }

      const pending = this.#pending;
      if (pending) {
        this.#pending = undefined;
        const generation = ++this.#generation;
        try {
          await this.#port.capture(session, generation, pending.value);
          this.#last = generation;
        } catch {
          // Retain newer edits in preference to retrying the older copy.
          if ((this.#phase as Phase) !== "cancel") {
            this.#pending ??= pending;
            this.#waitUntil = at + retry;
          }
          return;
        }
      }
      if (this.#phase === "apply" && !this.#pending) {
        try {
          if (this.#last) await this.#port.finishApplied(session, this.#last);
          else await this.#port.discard(session, 0);
          this.#phase = "done";
        } catch {
          this.#waitUntil = at + ackInterval;
        }
      }
    } catch {
      this.#waitUntil = at + retry;
    } finally {
      this.#running = false;
    }
  }
}
