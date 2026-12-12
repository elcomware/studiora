// What the shell around the frontend can do. The desktop app has native
// windows and folder dialogs; the browser shell (Wails server mode) has
// neither, so folders are typed as paths and Studio opens in a tab.
import { Desktop } from "./api";

export type Shell = { browser: boolean };

let cached: Promise<Shell> | null = null;

export function shell(): Promise<Shell> {
  cached ??= Desktop.Shell().then((s) => ({ browser: !!s?.browser }));
  return cached;
}

// studioPath is the route of a project's Studio (read by main.tsx).
export const studioPath = (dir: string) => "/?studio=" + encodeURIComponent(dir);

// studioTab names a project's Studio tab, so opening it again focuses the
// same tab instead of a second editor on the same draft.
export const studioTab = (projectID: string) => "studiora-studio-" + projectID;
