import { createContext, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from "react";
import { usePrefs } from "../prefs";
import { interfaceLocales, loadFrench, translate, type InterfaceLocale, type Message, type MessageValues } from "./messages";
import type { ribbonCaption } from "./ribbonFrench";

// Do not expose a locale that can only translate part of the workspace.
// The catalog, preference and date/number pipeline can land independently.
export const interfaceLanguageReady = true;
// French captions load with the French words.
let inFrench: typeof ribbonCaption | undefined;
const loadCaptions = async () => { inFrench = (await import("./ribbonFrench")).ribbonCaption; };
const Locale = createContext<InterfaceLocale>("en");

export function InterfaceLanguage({ children }: PropsWithChildren) {
  const prefs = usePrefs();
  const wanted = interfaceLanguageReady ? prefs.interfaceLocale : "en";
  const [frenchReady, setFrenchReady] = useState(false);
  const shown = useRef(false);
  useEffect(() => {
    // Without the French words the English ones still make a usable app.
    if (wanted === "fr") void Promise.all([loadFrench(), loadCaptions()]).catch(() => undefined).then(() => setFrenchReady(true));
  }, [wanted]);
  const locale = wanted === "fr" && !frenchReady ? "en" : wanted;
  const starting = locale !== wanted && !shown.current;
  useEffect(() => { shown.current ||= !starting; }, [starting]);
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  // A French start waits a moment rather than flash in English.
  return starting ? null : <Locale.Provider value={locale}>{children}</Locale.Provider>;
}

export function useText() {
  const locale = useContext(Locale);
  return useMemo(() => {
    const format = interfaceLocales[locale].code;
    return {
      locale,
      text: (key: Message, values?: MessageValues) => translate(locale, key, values),
      caption: (value: string) => inFrench?.(locale, value) ?? value,
      date: new Intl.DateTimeFormat(format, { dateStyle: "medium" }),
      dateTime: new Intl.DateTimeFormat(format, { dateStyle: "medium", timeStyle: "short" }),
      number: new Intl.NumberFormat(format),
    };
  }, [locale]);
}
