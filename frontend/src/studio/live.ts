import { useEffect, useRef, useState } from "react";
import { Desktop, errorMessage, type Site } from "../api";
import { shell } from "../shell";

export type LivePhase = "checking" | "starting" | "stopping" | "opening";

export type LiveProblem = { code: string; details: string; tools?: string[] | null };
export type LivePreparation = { kind: string; approximateBytes?: number };

export type Live = {
  preparation: LivePreparation | null;
  confirmPreparation: () => Promise<void>;
  dismissPreparation: () => void;
  site: Site | null;
  phase: LivePhase | null;
  start: () => Promise<void>;
  cancel: () => void;
  stop: () => Promise<void>;
  open: (url: string) => Promise<void>;
};

type Call<T> = PromiseLike<T> & { cancel?: () => unknown };
type Operation = { phase: LivePhase; call?: Call<unknown> };

function cancelCall(call?: Call<unknown>) {
  void Promise.resolve(call?.cancel?.()).catch(() => undefined);
}

// One instance per Studio: the ribbon and File panel reflect the same action.
// An operation token guards both concurrent clicks and late delivery.
export function useLive(dir: string, onError: (problem: LiveProblem | null) => void, enabled = true): Live {
  const [site, setSite] = useState<Site | null>(null);
  const [phase, setPhase] = useState<LivePhase | null>(null);
  const [preparation, setPreparation] = useState<LivePreparation | null>(null);
  const pendingPreparation = useRef<LivePreparation | null>(null);
  const current = useRef<Operation | null>(null);
  const probe = useRef<Call<Site> | null>(null);
  const browser = useRef<boolean | null>(null);
  const actionVersion = useRef(0);

  useEffect(() => {
    setSite(null);
    setPhase(null);
    pendingPreparation.current = null;
    setPreparation(null);
    if (!enabled) return;
    const status = Desktop.LiveStatus(dir);
    probe.current = status;
    void status.then(
      (value) => { if (probe.current === status) setSite(value); },
      (err) => { if (probe.current === status) onError({ code: "preview-unavailable", details: errorMessage(err) }); },
    );
    void shell().then((value) => { browser.current = value.browser; }, () => undefined);
    return () => {
      probe.current = null;
      cancelCall(status);
      const active = current.current;
      current.current = null;
      // A stop already requested must finish even if the UI is gone.
      if (active?.phase === "checking" || active?.phase === "starting") cancelCall(active.call);
    };
  }, [dir, enabled, onError]);

  // Poll only an active runtime, with at most one request in flight.
  // Long CMS refreshes never occupy the UI's action lock.
  useEffect(() => {
    if (!enabled || (site?.state !== "running" && site?.state !== "starting")) return;
    let live = true;
    let pending: Call<Site> | undefined;
    let lastError = "";
    let lastVersion = actionVersion.current;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => { timer = setTimeout(poll, 750); };
    async function poll() {
      if (current.current) {
        schedule();
        return;
      }
      const version = actionVersion.current;
      // An empty poll may clear its own prior status error, but it must
      // not erase feedback from a newer explicit action (for example Stop).
      if (lastVersion !== version) {
        lastVersion = version;
        lastError = "";
      }
      try {
        pending = Desktop.LiveStatus(dir);
        const snapshot = await pending;
        if (!live || actionVersion.current !== version) return;
        setSite(snapshot);
        const err = snapshot.refreshError || (snapshot.state === "failed" ? snapshot.error : "") || "";
        if (err !== lastError) onError(err ? { code: "preview-unavailable", details: err } : null);
        lastError = err;
      } catch (err) {
        if (!live || actionVersion.current !== version) return;
        const message = errorMessage(err);
        if (lastError !== message) onError({ code: "preview-unavailable", details: message });
        lastError = message;
      } finally {
        pending = undefined;
        if (live) schedule();
      }
    }
    schedule();
    return () => {
      live = false;
      clearTimeout(timer);
      cancelCall(pending);
    };
  }, [dir, enabled, onError, site?.state]);

  function begin(next: LivePhase) {
    if (!enabled || current.current || pendingPreparation.current) return null;
    probe.current = null;
    actionVersion.current++;
    const token: Operation = { phase: next };
    current.current = token;
    setPhase(next);
    onError(null);
    return token;
  }

  function finish(token: Operation) {
    if (current.current !== token) return;
    current.current = null;
    setPhase(null);
  }

  async function launch(token: Operation) {
    token.phase = "starting";
    setPhase("starting");
    const request = Desktop.StartLive(dir);
    token.call = request;
    const next = await request;
    if (current.current === token) setSite(next);
  }

  async function start() {
    const token = begin("checking");
    if (!token) return;
    try {
      const requestCheck = Desktop.CheckLive(dir);
      token.call = requestCheck;
      const check = await requestCheck;
      if (current.current !== token) return;
      if (!check.ok) {
        onError(check.problem ?? { code: "preview-unavailable", details: check.message ?? "" });
        return;
      }
      if (check.preparation?.kind === "download") {
        pendingPreparation.current = check.preparation;
        setPreparation(check.preparation);
        return;
      }
      await launch(token);
    } catch (err) {
      if (current.current === token) onError({ code: "preview-unavailable", details: errorMessage(err) });
    } finally {
      finish(token);
    }
  }

  function dismissPreparation() {
    pendingPreparation.current = null;
    setPreparation(null);
  }

  async function confirmPreparation() {
    if (!pendingPreparation.current) return;
    dismissPreparation();
    const token = begin("starting");
    if (!token) return;
    try {
      await launch(token);
    } catch (err) {
      if (current.current === token) onError({ code: "preview-unavailable", details: errorMessage(err) });
    } finally {
      finish(token);
    }
  }

  function cancel() {
    const token = current.current;
    // The prerequisite check has no site to tear down. Startup itself owns
    // Go runtime cleanup and must settle before the same project retries.
    if (token?.phase !== "checking") return;
    finish(token);
    cancelCall(token.call);
  }

  async function stop() {
    const token = begin("stopping");
    if (!token) return;
    try {
      await Desktop.StopLive(dir);
      if (current.current === token) setSite(null);
    } catch (err) {
      if (current.current === token) onError({ code: "preview-unavailable", details: errorMessage(err) });
    } finally {
      finish(token);
    }
  }

  async function open(url: string) {
    const token = begin("opening");
    if (!token) return;
    try {
      if (browser.current ?? (await shell()).browser) {
        const local = new URL(url);
        if (local.protocol !== "http:" || !["127.0.0.1", "localhost"].includes(local.hostname) || local.username || local.password) {
          throw new Error("Only local sites can be opened.");
        }
        if (current.current !== token) return;
        // Open a blank tab during the click to reliably detect blocking.
        // Clear the opener before letting the site's content load.
        const tab = window.open("about:blank", "_blank");
        if (!tab) throw new Error("The browser blocked the live preview tab. Allow pop-ups and try again.");
        tab.opener = null;
        tab.location.replace(local.href);
      } else if (current.current === token) {
        await Desktop.OpenLive(url);
      }
    } catch (err) {
      if (current.current === token) onError({ code: "preview-unavailable", details: errorMessage(err) });
    } finally {
      finish(token);
    }
  }

  return { site, phase, start, cancel, stop, open, preparation, confirmPreparation, dismissPreparation };
}
