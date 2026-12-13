import { useCallback, useEffect, useState } from "react";
import { Desktop, errorMessage, type Site } from "../api";
import { shell } from "../shell";

// useLive runs the project on its home CMS (WordPress via Playground). One
// instance per Studio, so the ribbon and the File panel show the same state.
export type Live = {
  site: Site | null;
  busy: boolean;
  start: () => Promise<void>;
  stop: () => Promise<void>;
  open: (url: string) => Promise<void>;
};

export function useLive(dir: string, onError: (message: string) => void): Live {
  const [site, setSite] = useState<Site | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Desktop.LiveStatus(dir)
      .then(setSite)
      .catch(() => undefined);
  }, [dir]);

  const start = useCallback(async () => {
    setBusy(true);
    onError("");
    try {
      const check = await Desktop.CheckLive(dir);
      if (!check.ok) {
        onError(check.message);
        return;
      }
      setSite(await Desktop.StartLive(dir));
    } catch (e) {
      onError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }, [dir, onError]);

  const stop = useCallback(async () => {
    setBusy(true);
    try {
      await Desktop.StopLive(dir);
      setSite(await Desktop.LiveStatus(dir));
    } finally {
      setBusy(false);
    }
  }, [dir]);

  // The desktop app asks Go to open the system browser; in the browser
  // shell the page is already in a browser, so it opens a tab itself.
  const open = useCallback(
    async (url: string) => {
      onError("");
      try {
        if ((await shell()).browser) {
          // With noopener, window.open returns null even on success.
          window.open(url, "_blank", "noopener");
        } else {
          await Desktop.OpenLive(url);
        }
      } catch (e) {
        onError(errorMessage(e));
      }
    },
    [onError],
  );

  return { site, busy, start, stop, open };
}
