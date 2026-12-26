import { useState } from "react";
import type { TargetChoice } from "../api";
import { useText } from "../i18n/InterfaceLanguage";
import type { Message } from "../i18n/messages";
import { CmsLogo } from "./CmsLogo";
import { capabilityRows } from "./capabilities";
import { spec, type Doc } from "./doc";
import { styleProps } from "./styles";

const features: Record<string, Message> = {
  "site.language": "panel.language",
  "site.locales": "panel.contentLanguages",
  "site.direction": "panel.direction",
  "site.icon": "panel.favicon",
  "site.thumbnail": "panel.themeThumbnail",
  "site.customCss": "panel.css",
  "site.customJs": "export.capabilityScripts",
  "site.seo": "panel.seo",
  "site.storefront": "panel.storefront",
  "tokens.scrollToTop": "export.capabilityBackToTop",
  "node.contact-form": "export.capabilityContact",
  "section.gallery": "export.capabilityGallery",
  "element.dividerGallery": "dividers.title",
};

const states: Record<string, Message> = {
  native: "export.capabilityNative",
  emulated: "export.capabilityEmulated",
  companion: "export.capabilityCompanion",
  none: "export.capabilityMissing",
};

const tokenLabels: Record<string, string> = {
  colors: "Colour scheme", fonts: "Fonts", fontSizes: "Font sizes",
  contentWidth: "Content width", wideWidth: "Wide width", regionGap: "Space between header, page and footer", base: "Text and tables",
  spacing: "Spacing scale", body: "Body", elements: "Element defaults",
};

export function capabilityLabel(feature: string, text: (message: Message) => string, caption: (label: string) => string, locale = "en") {
  if (feature === "site.scrollbar") return locale === "fr" ? "Barre de défilement du site" : "Website scrollbar";
  if (feature === "element.richListItem") return locale === "fr" ? "Éléments de liste enrichis" : "Rich list items";
  if (feature === "element.visitorList") return locale === "fr" ? "Outils de liste pour les visiteurs" : "Visitor list tools";
  if (feature === "container.background") return locale === "fr" ? "Fond : image, diaporama, couleurs ou vidéo" : "Background: picture, slideshow, colours or video";
  if (feature === "container.filter") return locale === "fr" ? "Filtre par étiquette" : "Filter by label";
  if (feature === "container.photoViewer") return locale === "fr" ? "Photos qui s’ouvrent au clic" : "Photos that open on a click";
  if (feature === "node.common.filterLabels") return locale === "fr" ? "Étiquettes de filtre" : "Filter labels";
  if (features[feature]) return text(features[feature]);
  const [group, key] = feature.split(".", 2);
  if (feature === "node.common.anchor") return caption("Anchor");
  const label = group === "node" ? spec(key)?.label :
    group === "style" ? styleProps.find((item) => item.key === key)?.label :
    group === "tokens" ? tokenLabels[key] : undefined;
  return caption(label ?? key?.replace(/-+/g, " ") ?? feature);
}

export function CapabilityMatrix({ doc, targets }: { doc: Doc; targets: TargetChoice[] }) {
  const { text, caption, locale } = useText();
  const [usedOnly, setUsedOnly] = useState(true);
  const result = capabilityRows(doc, targets, usedOnly);
  if (!result.targets.some((target) => target.capabilities?.length)) return null;
  return <details className="export-capabilities">
    <summary>{text("export.capabilities")}</summary>
    <label className="export-capability-filter">
      <input type="checkbox" checked={usedOnly} onChange={(event) => setUsedOnly(event.target.checked)} />
      {text("export.capabilitiesOnlyUsed")}
    </label>
    {result.rows.length === 0 ? <p className="muted small">{text("export.capabilitiesEmpty")}</p> :
      <div className="export-capability-scroll" role="region" aria-label={text("export.capabilities")} tabIndex={0}>
        <table className="export-capability-table">
          <thead><tr>
            <th scope="col">{text("export.capabilityFeature")}</th>
            {result.targets.map((target) => <th key={target.id} scope="col">
              <span className="cms-name"><CmsLogo id={target.id} size={20} />{target.name}</span>{target.targetVersion && <small className="muted">{target.targetVersion}</small>}
            </th>)}
          </tr></thead>
          <tbody>{result.rows.map((row) => <tr key={row.feature}>
            <th scope="row">{capabilityLabel(row.feature, text, caption, locale)}</th>
            {row.cells.map((cell, index) => <td key={result.targets[index].id} title={cell?.note}>
              {text(cell && states[cell.support] ? states[cell.support] : "export.capabilityUnverified")}
              {cell?.companion && <small className="muted">{cell.companion}</small>}
            </td>)}
          </tr>)}</tbody>
        </table>
      </div>}
  </details>;
}
