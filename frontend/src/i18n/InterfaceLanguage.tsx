import { createContext, useContext, useEffect, useMemo, type PropsWithChildren } from "react";
import { usePrefs } from "../prefs";
import { interfaceLocales, translate, type InterfaceLocale, type Message, type MessageValues } from "./messages";
import { ribbonCaption } from "./ribbon";

// Do not expose a locale that can only translate part of the workspace.
// The catalog, preference and date/number pipeline can land independently.
export const interfaceLanguageReady = true;
const Locale = createContext<InterfaceLocale>("en");

export function InterfaceLanguage({ children }: PropsWithChildren) {
  const prefs = usePrefs();
  const locale = interfaceLanguageReady ? prefs.interfaceLocale : "en";
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return <Locale.Provider value={locale}>{children}</Locale.Provider>;
}

export function useText() {
  const locale = useContext(Locale);
  return useMemo(() => {
    const format = interfaceLocales[locale].code;
    return {
      locale,
      text: (key: Message, values?: MessageValues) => translate(locale, key, values),
      caption: (value: string) => ribbonCaption(locale, value),
      date: new Intl.DateTimeFormat(format, { dateStyle: "medium" }),
      dateTime: new Intl.DateTimeFormat(format, { dateStyle: "medium", timeStyle: "short" }),
      number: new Intl.NumberFormat(format),
    };
  }, [locale]);
}
