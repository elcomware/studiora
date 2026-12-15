// Stand-in for @wailsio/runtime in the e2e build (vite --mode e2e): binding
// calls go over HTTP to the real Go API served by internal/presentation/
// httpbridge, so the unchanged app runs in an ordinary browser.

export class CancellablePromise<T> extends Promise<T> {}

async function byID(id: number, ...args: unknown[]): Promise<unknown> {
  const res = await fetch(`/call/${id}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body?.message ?? `call ${id} failed (${res.status})`);
  return body;
}

export const Call = { ByID: byID };

// Model factories used by generated event bindings; identity is enough here.
const identity = (v: unknown) => v;
export const Create = new Proxy({} as Record<string, unknown>, { get: () => identity });

// OS window events are covered by the native smoke rather than the HTTP shim.
export const Events = { On: () => () => undefined };
