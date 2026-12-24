import type { StarterInfo } from "../api";
import type { InterfaceLocale } from "../i18n/messages";

// A starter carries its own translations. Without one it keeps its English.
export const starterCopy = (locale: InterfaceLocale, item: StarterInfo): StarterInfo =>
  ({ ...item, ...item.translations?.[locale] });

// "40 pages · English, French"
export function starterFacts(locale: InterfaceLocale, { pages, languages }: StarterInfo): string {
  const names = new Intl.DisplayNames(locale, { type: "language" });
  return [pages && `${pages} page${pages > 1 ? "s" : ""}`, languages?.map((tag) => names.of(tag)).join(", ")].filter(Boolean).join(" · ");
}
