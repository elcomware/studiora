import { alternateLanguage, type Doc } from "./doc";

export type HeroExtras = { badge?: string; secondaryPage?: string };

export function heroDestination(doc: Doc, pageId: string) {
  const active = doc.pages?.find(({ id }) => pageId === id);
  if (!active) return undefined;
  const locale = alternateLanguage(doc, active);
  const destination = (doc.pages ?? []).filter((page) => page.id !== pageId && page.status === "publish" && alternateLanguage(doc, page) === locale);
  return destination.find((page) => !page.home) ?? destination[0];
}

export function heroSecondaryDestinations(doc: Doc, pageId: string) {
  const active = doc.pages?.find(page => page.id === pageId);
  if (!active) return [];
  const locale = alternateLanguage(doc, active);
  const primary = heroDestination(doc, pageId);
  return (doc.pages ?? []).filter(page => page.id !== pageId && page.id !== primary?.id
    && page.status === "publish" && alternateLanguage(doc, page) === locale);
}
