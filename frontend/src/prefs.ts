import { useEffect, useState } from "react";
import { isInterfaceLocale, type InterfaceLocale } from "./i18n/messages";

// Application preferences (atlas screen 27): how Studiora behaves on this
// computer, for every project. Kept in the browser storage of the window
// (the desktop webview or the browser shell), never in a project.

export type Prefs = {
  // autosaveMs is how long Studio waits after an edit before saving.
  autosaveMs: number;
  // rulers and guides: whether a project opened for the first time shows them.
  rulers: boolean;
  guides: boolean;
  // reopenLast opens the most recent project in Studio at start.
  reopenLast: boolean;
  // The command row can be pinned open or folded to the always-visible tabs.
  ribbonCollapsed: boolean;
  // confirmDelete asks before a page or an asset is deleted.
  confirmDelete: boolean;
  // showPaid keeps tools of the paid plans in the menus, marked with a lock.
  showPaid: boolean;
  // This is the operator's locale, never the project's website language.
  interfaceLocale: InterfaceLocale;
};

export const defaultPrefs: Prefs = {
  autosaveMs: 600,
  rulers: true,
  guides: true,
  reopenLast: false,
  ribbonCollapsed: false,
  confirmDelete: true,
  showPaid: true,
  interfaceLocale: "en",
};
export const autosaveChoices = [300, 600, 1500, 3000];

const KEY = "studiora.prefs";
type Store = Pick<Storage, "getItem" | "setItem">;
const store = (): Store | null => (typeof localStorage === "undefined" ? null : localStorage);

// parsePrefs reads stored preferences, keeping only known keys of the right
// type, so an old or damaged entry never breaks the app.
export function parsePrefs(raw: string | null): Prefs {
  const out = { ...defaultPrefs };
  if (!raw) return out;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    if (isInterfaceLocale(v.interfaceLocale)) out.interfaceLocale = v.interfaceLocale;
    if (typeof v.autosaveMs === "number" && autosaveChoices.includes(v.autosaveMs)) out.autosaveMs = v.autosaveMs;
    for (const k of ["rulers", "guides", "reopenLast", "ribbonCollapsed", "confirmDelete", "showPaid"] as const) if (typeof v[k] === "boolean") out[k] = v[k];
  } catch {
    /* damaged: defaults */
  }
  return out;
}

const listeners = new Set<(p: Prefs) => void>();

export function getPrefs(s: Store | null = store()): Prefs {
  const raw = s?.getItem(KEY) ?? null;
  const prefs = parsePrefs(raw);
  // Until something is chosen, follow the computer's own language.
  if (!raw && typeof navigator !== "undefined" && /^fr\b/i.test(navigator.language)) prefs.interfaceLocale = "fr";
  return prefs;
}

export function setPrefs(patch: Partial<Prefs>, s: Store | null = store()): Prefs {
  const next = parsePrefs(JSON.stringify({ ...getPrefs(s), ...patch }));
  s?.setItem(KEY, JSON.stringify(next));
  listeners.forEach((f) => f(next));
  return next;
}

// usePrefs follows the preferences, updated when the dialog changes them.
export function usePrefs(): Prefs {
  const [p, setP] = useState(getPrefs);
  useEffect(() => {
    listeners.add(setP);
    return () => void listeners.delete(setP);
  }, []);
  return p;
}
