import type { TargetChoice } from "../api";
import type { Message, MessageValues } from "../i18n/messages";
import { authoredFeatures } from "./capabilities";
import type { Doc } from "./doc";

type Text = (key: Message, values?: MessageValues) => string;
type Target = Pick<TargetChoice, "id" | "name" | "description" | "reason" | "status" | "usable" | "live" | "home" | "capabilities">;

// Each destination in a few words, for a site, a theme and a plugin project.
const scopes: Record<string, { site: Message; theme: Message; plugin?: Message }> = {
  wordpress: { site: "export.scopeThemePages", theme: "export.scopeTheme", plugin: "export.scopePlugin" },
  html: { site: "export.scopeSite", theme: "export.scopeSite" },
  woocommerce: { site: "export.scopeShop", theme: "export.scopeShopTheme" },
  drupal: { site: "export.scopeThemePages", theme: "export.scopeTheme" },
};

export function exportScope(target: Target, kind: string | undefined, text: Text): string {
  if (target.status !== "available") return text("export.scopePlanned");
  if (!target.usable) return kind === "plugin" ? text("export.scopeOneCms") : target.reason ?? "";
  const key = scopes[target.id]?.[kind === "theme" || kind === "plugin" ? kind : "site"];
  return key ? text(key) : target.description;
}

export type Arrival = { part: Message; state: "in" | "addon" | "out" | "live" | "nolive"; addon?: string; note?: Message };

// What a destination receives, read from the features its exporter declares.
// Parts that only some sites have are listed when this design uses them.
export function exportArrivals(target: Target, kind: string | undefined, doc: Doc): Arrival[] {
  const used = authoredFeatures(doc);
  const cms = target.id !== "html";
  const row = (part: Message, feature: string): Arrival => {
    const found = target.capabilities?.find((entry) => entry.feature === feature);
    if (!found || found.support === "none") return { part, state: "out", note: cms ? "export.makeThere" : undefined };
    if (found.support === "companion") return { part, state: "addon", addon: found.companion };
    if (feature === "node.form" && !cms) return { part, state: "in", note: "export.formEmail" };
    return { part, state: "in", note: found.support === "emulated" && cms && feature.startsWith("node.") ? "export.closest" : undefined };
  };
  const rows: Arrival[] = [row("export.partDesign", "tokens.colors")];
  // A theme project's pages are only its preview, except on a finished website.
  rows.push(kind === "theme" && cms ? { part: "export.partPages", state: "out", note: "export.themeOnly" } : row("export.partPages", "node.paragraph"));
  rows.push(row("export.partMenus", "node.menu"));
  if (used.has("node.form")) rows.push(row("export.partForms", "node.form"));
  else if (used.has("node.contact-form")) rows.push(row("export.partForms", "node.contact-form"));
  if (used.has("site.seo")) rows.push(row("export.partSeo", "site.seo"));
  if (used.has("site.locales")) rows.push(row("export.partLanguages", "site.locales"));
  if (used.has("site.storefront") || target.id === "woocommerce") rows.push(row("export.partShop", "site.storefront"));
  rows.push(target.live
    ? { part: "export.partLive", state: "live", note: target.home ? "export.liveHome" : "export.liveOther" }
    : { part: "export.partLive", state: "nolive", note: cms ? "export.liveNone" : "export.liveFiles" });
  return rows;
}
