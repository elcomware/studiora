# LOG-019: bounded private checkpoint exploration

This is a design and detached pure scheduling spike, with four expected failures on the empty scheduler and four passing cases after implementation in Vitest 5.1.2. It does not write files, call the production API, claim crash durability or alter a product source ref. The thresholds here are illustrative, validated only as ordering rules, not new promises. Preserve working SIGTERM/review; physical power failure remains unverified.

Bounded private checkpoint for unexpected native process loss (design only).
- Evidence the ordinary saved text and current SIGTERM recovery path remain sound. The expanded editor's pending input is in a React ref; renderer death leaves that ref gone. Public outputs, site.json and normal Apply must remain unchanged. Not a literal guarantee against power loss.
- Reuse the existing typed writerSnapshot validation (path/snapshot identity) and the explicit recovery-review flow; don't reuse KeepInterruptedDraft for periodic input: it inventories design/history and writes a full new named version per call, publishes 0644, and versions are deliberately project-owned state. Avoid writing tokens/media or historical draft copies into exported paths.
- A bounded adapter should store one owner-only slot per native editing session in the application's private data area, keyed by exact project's canonical location identity plus internal project ID and random session, not user-provided relative paths. One in-flight checkpoint keeps monotonic generations. Queue latest text only, coalesce input and add a max wait selected from measurements. Save applied revision first; clear by exact session/generation only after observed applied revision or an explicit Cancel/Discard. A raced completion must not recreate a discarded draft. Simultaneous sessions never overwrite each other's records.
- Atomic path: securely open private root, create exclusive owner-only temporary sibling, write and file-sync, install by exact same-directory replacement, sync parent where supported. Selective failure preserves last valid slot; surface failures without freezing editor or stopping later retry. Do not silently restore; show explicit Review and Save, unchanged primary bytes during review. Prefer a bounded typed edit envelope or reference to base digest and node path rather than copying 1,000-page documents every keystroke.
- Acceptance: disposable native real writer, checkpoint observed with plain+bold content, primary exact bytes unchanged, hard process termination, reopen and verify read-only Review, explicit Save then slot cleared. Prove Cancel or conflicting edit cannot erase another session, rapid typing bounded and no overlapping writes, recovery outside exports/resolved open workspace. File permission/flush proof separately; Windows runtime and an actual hardware power cut are different gates. Keep current tested SIGTERM path as fallback and do not weaken thirty-day/history limits.

## Detached queue.ts
```ts
type Op = { id:number; kind:"write"; value:string } | { id:number; kind:"clear" };
const quiet = 2_000, ceiling = 10_000, backoff = 2_000;
// Pure ordering sketch for one native writer session, not a timer or disk API.
export class WriterCheckpoint {
  #pending?: { first:number; latest:number; value:string };
  #active?: Op;
  #serial = 0;
  #retryAt = 0;
  #closed = false;
  #clearPending = false;

  offer(value:string, at:number) {
    if (this.#closed) return;
    this.#pending = { first:this.#pending?.first ?? at, latest:at, value };
  }

  // Caller uses this only after explicit discard or acknowledged Apply.
  finish(_at:number) {
    if (this.#closed) return;
    this.#closed = true;
    this.#pending = undefined;
    this.#clearPending = this.#serial > 0;
  }

  take(at:number):Op|null {
    if (this.#active || at<this.#retryAt) return null;
    if (this.#closed) {
      return this.#clearPending ? this.#active={id:++this.#serial,kind:"clear"} : null;
    }
    const pending=this.#pending;
    if (!pending || at<Math.min(pending.latest+quiet,pending.first+ceiling)) return null;
    this.#pending=undefined;
    return this.#active={id:++this.#serial,kind:"write",value:pending.value};
  }

  settle(id:number, ok:boolean, at:number) {
    const operation=this.#active;
    if (!operation || operation.id!==id) return;
    this.#active=undefined;
    if (ok) {
      this.#retryAt=0;
      if (operation.kind==="clear") this.#clearPending=false;
      return;
    }
    this.#retryAt=at+backoff;
    if (!this.#closed && operation.kind==="write" && !this.#pending) {
      this.#pending={first:at,latest:at,value:operation.value};
    }
  }
}
```

## Detached queue.test.ts
```ts
import { expect, test } from "vitest";
import { WriterCheckpoint } from "./queue";

test("bursts coalesce after 2s idle and continuous typing cannot defer the first copy past 10s",()=>{
  const idle=new WriterCheckpoint(); idle.offer("draft A",0); idle.offer("draft B",800);
  expect(idle.take(2799)).toBeNull(); expect(idle.take(2800)).toEqual({id:1,kind:"write",value:"draft B"});
  const burst=new WriterCheckpoint();
  for(let t=0;t<=9600;t+=800) { burst.offer(String(t),t); expect(burst.take(t)).toBeNull(); }
  expect(burst.take(10000)).toEqual({id:1,kind:"write",value:"9600"});
});
test("a running write cannot lose the latest edit or permit a parallel write",()=>{
  const q=new WriterCheckpoint(); q.offer("earlier",0);
  expect(q.take(2000)).toEqual({id:1,kind:"write",value:"earlier"});
  q.offer("latest",2300); expect(q.take(5000)).toBeNull();
  q.settle(0,true,5000); expect(q.take(5001)).toBeNull();
  q.settle(1,true,5200); expect(q.take(5200)).toEqual({id:2,kind:"write",value:"latest"});
  q.settle(2,true,5400); expect(q.take(8000)).toBeNull();
});
test("confirmed close orders removal only after the running write and never resurrects a draft",()=>{
  const q=new WriterCheckpoint(); q.offer("writing",0); expect(q.take(2000)).toEqual({id:1,kind:"write",value:"writing"});
  q.finish(2010); q.offer("ignore exited UI",2011); expect(q.take(2030)).toBeNull();
  q.settle(1,true,2040); expect(q.take(2040)).toEqual({id:2,kind:"clear"});
  q.settle(2,false,2050); expect(q.take(2500)).toBeNull();
  expect(q.take(4050)).toEqual({id:3,kind:"clear"});
  q.settle(3,true,4110); expect(q.take(20000)).toBeNull();
});
test("failed writes back off, then retry only the most recent text",()=>{
  const q=new WriterCheckpoint(); q.offer("first",0); q.take(2000); q.settle(1,false,2100);
  q.offer("new",2200); expect(q.take(4099)).toBeNull();
  expect(q.take(4200)).toEqual({id:2,kind:"write",value:"new"});
});
```
