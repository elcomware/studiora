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
export const Clipboard = { SetText: (text: string) => navigator.clipboard.writeText(text) };

// The e2e build has no window. A test reads what the window bar asked for.
const asked = (action: string) => {
  window.dispatchEvent(new CustomEvent("studiora:e2e:window", { detail: action }));
  return Promise.resolve();
};
export const System = { IsWindows: () => false };
let maximised = false;
export const Window = {
  Minimise: () => asked("minimise"),
  ToggleMaximise: () => {
    maximised = !maximised;
    window.dispatchEvent(new Event("resize"));
    return asked("toggle-maximise");
  },
  IsMaximised: () => Promise.resolve(maximised),
  Close: () => asked("close"),
};

// Model factories used by generated event bindings; identity is enough here.
const identity = (v: unknown) => v;
export const Create = new Proxy({} as Record<string, unknown>, { get: () => identity });

// The e2e build alone accepts synthetic notifications. Actual OS signals,
// the native window and its quit decision are covered by the native smoke.
export const Events = {
  Emit: (name: string) => asked(name),
  On(name: string, handle: (event: { name: string; data: unknown }) => void) {
    const receive = (event: Event) => {
      const incoming = (event as CustomEvent<{ name: string; data: unknown }>).detail;
      if (incoming?.name === name) handle(incoming);
    };
    window.addEventListener("studiora:e2e:native-event", receive);
    return () => window.removeEventListener("studiora:e2e:native-event", receive);
  },
};
