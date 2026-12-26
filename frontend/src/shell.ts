// What the shell around the frontend can do. The desktop app has a native
// folder dialog; the browser shell (Wails server mode) does not, so folders
// are typed as paths. Both have one window: the project list and Studio
// take turns in it (ADR 0010).
import { Desktop } from "./api";

export type Shell = { browser: boolean; windowBar: boolean };

let cached: Promise<Shell> | null = null;

export function shell(): Promise<Shell> {
  cached ??= Desktop.Shell().then((s) => ({ browser: !!s?.browser, windowBar: !!s?.windowBar }), (error) => {
    cached = null;
    throw error;
  });
  return cached;
}

// studioPath is the URL of a project's Studio. It lives in the address so a
// reload stays in Studio and Back returns to the project list.
export const studioPath = (dir: string) => "/?studio=" + encodeURIComponent(dir);

// studioDirFromURL reads the project Studio is showing, or "" on the list.
export const studioDirFromURL = () => new URLSearchParams(window.location.search).get("studio") ?? "";
