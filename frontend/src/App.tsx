import { Events } from "@wailsio/runtime";
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { askText } from "./dialogs";
import { useText } from "./i18n/InterfaceLanguage";
import { getPrefs } from "./prefs";
import { Desktop, errorMessage, type RecentEntry } from "./api";
import { shell, studioDirFromURL, studioPath } from "./shell";
import { Studio, type LeaveGuard, type StudioNav } from "./studio/Studio";
import type { DeskView } from "./screens/ProjectDesk";

const ProjectDesk = lazy(() => import("./screens/ProjectDesk"));

type View = DeskView | { kind: "studio"; dir: string; visit?: number };

// One window (ADR 0010): the project list and Studio take turns. Studio's
// address is /?studio=<dir>, so Back (the browser's, or "← Projects")
// returns to the list.
const initialView = (): View => {
  const dir = studioDirFromURL();
  return dir ? { kind: "studio", dir } : { kind: "home" };
};

export default function App() {
  const { text } = useText();
  const [view, setView] = useState<View>(initialView);
  const viewRef = useRef(view);
  viewRef.current = view;
  // Back and Forward can follow each other faster than the screen draws.
  const visits = useRef(0);
  const show = useCallback((next: View) => {
    viewRef.current = next;
    setView(next);
  }, []);
  // Studio sets this: it finishes saving (or asks) before Studio closes.
  const leaveGuard = useRef<LeaveGuard | null>(null);
  // Where to go once Studio has closed: its project (default), the
  // new-project wizard or the folder chooser (File › New, File › Open).
  const afterLeave = useRef<StudioNav | null>(null);
  const [recent, setRecent] = useState<RecentEntry[]>([]);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      setRecent((await Desktop.Recent()) ?? []);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const respond = async (token: unknown, origin: "native" | "shutdown") => {
      if (typeof token !== "number" || !Number.isSafeInteger(token) || token < 1) return;
      let leave = viewRef.current.kind !== "studio";
      try {
        if (leaveGuard.current) leave = await leaveGuard.current(origin);
      } catch (cause) {
        setError(errorMessage(cause));
        leave = false;
      }
      try {
        await Desktop.CompleteNativeClose(token, leave);
      } catch (cause) {
        setError(errorMessage(cause));
      }
    };
    const unsubscribe = Events.On("studiora:close-request", (event) => { void respond(event.data, "native"); });
    const unsubscribeShutdown = Events.On("studiora:shutdown-request", (event) => { void respond(event.data, "shutdown"); });
    let active = true;
    void shell().then((info) => {
      if (active && !info.browser) return Desktop.NativeCloseReady();
    }).catch((cause) => { if (active) setError(errorMessage(cause)); });
    return () => { active = false; unsubscribe(); unsubscribeShutdown(); };
  }, []);

  const openStudio = useCallback((dir: string) => {
    window.history.pushState({ studiora: "studio" }, "", studioPath(dir));
    setView({ kind: "studio", dir });
  }, []);

  // Preferences › Open the last project in Studio at start: once per
  // start, from the project list only, so "← Projects" stays there.
  useEffect(() => {
    if (!recent.length || sessionStorage.getItem("studiora.started")) return;
    sessionStorage.setItem("studiora.started", "1");
    if (getPrefs().reopenLast && viewRef.current.kind === "home") openStudio(recent[0].dir);
  }, [recent, openStudio]);

  // leaveStudio saves what is pending, then stops the project's live site,
  // as closing a Studio window used to. False: the user chose to stay.
  const leaveStudio = useCallback(
    async (dir: string) => {
      if (leaveGuard.current && !(await leaveGuard.current())) {
        afterLeave.current = null;
        return false;
      }
      try {
        const site = await Desktop.LiveStatus(dir);
        if (site.state === "running" || site.state === "starting") await Desktop.StopLive(dir);
      } catch (e) {
        setError(text("project.previewShutdownError", { reason: errorMessage(e) }));
      }
      document.title = "Studiora";
      return true;
    },
    [text],
  );

  // arrive shows what comes after Studio: its project, or File › New/Open.
  const openExistingRef = useRef<() => void>(() => undefined);
  const arrive = useCallback(
    (dir: string) => {
      const next = afterLeave.current;
      afterLeave.current = null;
      if (next === "new") show({ kind: "new" });
      else if (next && typeof next === "object") openStudio(next.dir);
      else {
        show({ kind: "project", dir });
        if (next === "open") openExistingRef.current();
      }
    },
    [openStudio, show],
  );

  // The browser's Back (or "← Projects") left Studio's address.
  useEffect(() => {
    const onPop = async () => {
      const cur = viewRef.current;
      const dir = studioDirFromURL();
      if (cur.kind === "studio" && dir !== cur.dir) {
        if (!(await leaveStudio(cur.dir))) {
          window.history.pushState({ studiora: "studio" }, "", studioPath(cur.dir));
          return;
        }
        await refresh();
        // Forward may have come back to Studio while the project was saved:
        // it opens afresh, since leaving has already stopped its preview.
        const now = studioDirFromURL();
        if (now) {
          afterLeave.current = null;
          show({ kind: "studio", dir: now, visit: ++visits.current });
        } else arrive(cur.dir);
      } else if (cur.kind !== "studio" && dir) {
        show({ kind: "studio", dir, visit: ++visits.current });
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [leaveStudio, refresh, arrive, show]);

  const backToProjects = useCallback(
    async (dir: string) => {
      if (window.history.state?.studiora === "studio") {
        window.history.back(); // handled by onPop, like the browser's Back
        return;
      }
      // Opened straight at Studio's address (a reload): replace, don't go back.
      if (!(await leaveStudio(dir))) return;
      window.history.replaceState(null, "", "/");
      await refresh();
      arrive(dir);
    },
    [leaveStudio, refresh, arrive],
  );

  openExistingRef.current = openExisting;
  if (view.kind === "studio") {
    return (
      <Studio
        key={`${view.visit ?? 0} ${view.dir}`}
        dir={view.dir}
        onBack={() => backToProjects(view.dir)}
        onNavigate={(to) => {
          afterLeave.current = to;
          backToProjects(view.dir);
        }}
        guard={leaveGuard}
      />
    );
  }

  async function openExisting() {
    setError("");
    try {
      const dir = (await shell()).browser
        ? ((await askText(text("project.existingFolder"), "", text("common.open"))) ?? "").trim()
        : await Desktop.ChooseFolder(text("project.chooseExisting"));
      if (!dir) return;
      const sum = await Desktop.OpenProject(dir);
      await refresh();
      setView({ kind: "project", dir: sum.dir });
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return <Suspense fallback={<p role="status" className="muted">{text("project.loading")}</p>}>
    <ProjectDesk view={view} setView={setView} recent={recent} error={error} setError={setError}
      onOpenExisting={() => void openExisting()}
      onResume={async (dir) => { const project = await Desktop.OpenStudio(dir); openStudio(project.dir); }}
      onCreated={(dir) => { openStudio(dir); void refresh(); }}
      onOpenStudio={openStudio}
      onForget={async (dir) => {
        try {
          await Desktop.Forget(dir);
          await refresh();
          setView({ kind: "projects" });
        } catch (error) { setError(errorMessage(error)); }
      }} />
  </Suspense>;
}
