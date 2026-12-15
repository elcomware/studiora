import { useState } from "react";
import type { TargetChoice } from "../api";
import { useText } from "../i18n/InterfaceLanguage";
import type { Message } from "../i18n/messages";
import { capabilityRows } from "./capabilities";
import type { Doc } from "./doc";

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
};

const states: Record<string, Message> = {
  native: "export.capabilityNative",
  emulated: "export.capabilityEmulated",
  companion: "export.capabilityCompanion",
  none: "export.capabilityMissing",
};

export function CapabilityMatrix({ doc, targets }: { doc: Doc; targets: TargetChoice[] }) {
  const { text } = useText();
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
              {target.name}{target.targetVersion && <small className="muted">{target.targetVersion}</small>}
            </th>)}
          </tr></thead>
          <tbody>{result.rows.map((row) => <tr key={row.feature}>
            <th scope="row">{features[row.feature] ? text(features[row.feature]) : row.feature}</th>
            {row.cells.map((cell, index) => <td key={result.targets[index].id} title={cell?.note}>
              {text(cell && states[cell.support] ? states[cell.support] : "export.capabilityUnverified")}
              {cell?.companion && <small className="muted">{cell.companion}</small>}
            </td>)}
          </tr>)}</tbody>
        </table>
      </div>}
  </details>;
}
