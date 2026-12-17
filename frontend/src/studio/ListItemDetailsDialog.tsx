import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { assetOf, assetRef, useAssetsContext } from "./assets";
import { listItemDetails, listItemDetailKeys, type ListItemDetailKey, type ListItemDetails } from "./listItemDetails";
import { safeURL } from "./richtext";
import { ToolDialog } from "./ToolDialog";
import type { DNode } from "./doc";

const labels = {
  en: {
    title: "List item details", hint: "Add optional details without replacing the item’s title or nested list.",
    summary: "Summary", badge: "Badge", image: "Project image", alt: "Image description",
    action: "Button label", destination: "Button destination", apply: "Apply details", noImage: "No image",
    cannotFind: "Choose an existing project image or remove this image.", needAlt: "Describe the image before applying.",
    text: "Keep the text within each field’s character limit.", needLink: "Give the button both a label and a destination.",
    badLink: "Use a valid web address, site path or page section.", stale: "This item changed. Close this window and reopen it.",
  },
  fr: {
    title: "Détails de l’élément de liste", hint: "Ajoutez des détails sans remplacer le titre ni la sous-liste de cet élément.",
    summary: "Résumé", badge: "Badge", image: "Image du projet", alt: "Description de l’image",
    action: "Libellé du bouton", destination: "Destination du bouton", apply: "Appliquer les détails", noImage: "Aucune image",
    cannotFind: "Choisissez une image existante du projet ou retirez cette image.", needAlt: "Décrivez l’image avant d’appliquer les détails.",
    text: "Respectez la limite de caractères de chaque champ.", needLink: "Donnez au bouton un libellé et une destination.",
    badLink: "Utilisez une adresse web valide, un chemin du site ou une section de page.", stale: "Cet élément a changé. Fermez et rouvrez cette fenêtre.",
  },
} as const;

const limits = { richItemSummary: 400, richItemBadge: 48, richItemAlt: 180, richItemAction: 80, richItemURL: 2048 } as const;
const raster = (name: string) => name.length <= 153 && /^[a-z0-9][a-z0-9._-]*\.(png|jpe?g|webp|gif|avif)$/.test(name) && !name.includes("..");
const controls = /[\p{Cc}\p{Cs}]/u;

function validLink(value: string) {
  if (!safeURL(value) || value.includes("\\")) return false;
  if (!/^https?:\/\//i.test(value)) return true;
  try { return !!new URL(value).hostname; } catch { return false; }
}

export default function ListItemDetailsDialog({ snapshot, stale, onClose, onApply }: {
  snapshot: DNode; stale: boolean; onClose: () => void; onApply: (details: ListItemDetails) => boolean;
}) {
  const { text, locale } = useText();
  const copy = labels[locale];
  const id = useId();
  const media = useAssetsContext();
  const [fields, setFields] = useState(() => listItemDetails(snapshot));
  const [rejected, setRejected] = useState(false);
  const images = media?.list.filter(a => a.kind === "image" && raster(a.name)) ?? [];
  const initial = listItemDetails(snapshot);
  const value = Object.fromEntries(listItemDetailKeys.map(key => [key, fields[key].trim()])) as ListItemDetails;
  const selected = assetOf(value.richItemImage);
  const known = images.some(a => a.name === selected);
  const textInvalid = (Object.keys(limits) as (keyof typeof limits)[]).some(key =>
    [...value[key]].length > limits[key] || controls.test(key === "richItemSummary" ? value[key].replace(/\n/g, "") : value[key]));
  const issue = stale || rejected ? copy.stale :
    value.richItemImage && !known ? copy.cannotFind :
    !!value.richItemImage !== !!value.richItemAlt ? copy.needAlt :
    textInvalid ? copy.text :
    !!value.richItemAction !== !!value.richItemURL ? copy.needLink :
    value.richItemURL && !validLink(value.richItemURL) ? copy.badLink : "";
  const unchanged = listItemDetailKeys.every(key => initial[key] === value[key]);
  const edit = (key: ListItemDetailKey, value: string) => setFields(fields => ({ ...fields, [key]: value }));

  return <ToolDialog title={copy.title} hint={copy.hint} icon="list" size="compact" focusId={`${id}-summary`} onClose={onClose}
    actions={<><button type="button" onClick={onClose}>{text("common.cancel")}</button>
      <button type="button" className="primary" disabled={!!issue || unchanged}
        onClick={() => { if (!onApply(value)) setRejected(true); }}>{copy.apply}</button></>}>
    <div className="field compact"><label htmlFor={`${id}-summary`}>{copy.summary}</label>
      <textarea id={`${id}-summary`} rows={3} value={fields.richItemSummary} onChange={e => edit("richItemSummary", e.target.value)} />
    </div>
    <label className="field compact">{copy.badge}
      <input value={fields.richItemBadge} onChange={e => edit("richItemBadge", e.target.value)} />
    </label>
    <div className="field compact"><label htmlFor={`${id}-image`}>{copy.image}</label>
      <select id={`${id}-image`} value={selected} onChange={e => {
        const image = e.currentTarget.value;
        setFields(fields => ({ ...fields, richItemImage: image ? assetRef(image) : "", richItemAlt: "" }));
      }}>
        <option value="">{copy.noImage}</option>
        {selected && !known && <option value={selected} disabled>{selected}</option>}
        {images.map(({name}) => <option key={name} value={name}>{name}</option>)}
      </select>
    </div>
    {!!selected && <label className="field compact">{copy.alt}
      <input value={fields.richItemAlt} onChange={e => edit("richItemAlt", e.target.value)} />
    </label>}
    <label className="field compact">{copy.action}
      <input value={fields.richItemAction} onChange={e => edit("richItemAction", e.target.value)} />
    </label>
    <label className="field compact">{copy.destination}
      <input value={fields.richItemURL} placeholder="#contact" onChange={e => edit("richItemURL", e.target.value)} />
    </label>
    {issue && <p className="small" role="status">{issue}</p>}
  </ToolDialog>;
}
