import { useId, useMemo, useState, type ReactNode } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import type { Doc, Page } from "./doc";
import { Icon } from "./icons";
import { applyPageSectionKit, pageSectionKits, planPageSectionKit, type PageSectionKit, type PageSectionKitPiece } from "./pageSectionKits";

export const pageKitCopy = {
  en: {
    views: "Template gallery views", layouts: "Layouts", kits: "Section kits",
    pick: "Page kit", include: "Sections to add", add: "Add selected sections",
    empty: "Check at least one section.",
    hint: "Adds editable sections at the end of this page. Nothing is replaced or published. Review sample content before publishing.",
    stale: "This page changed. Reopen the gallery to review the latest page.",
    names: { home: "Home", about: "About", services: "Services", contact: "Contact", landing: "Landing", article: "Article", event: "Event", publication: "Publication" },
    publication: { "publication-overview": "Overview", "publication-details": "Publication details", "publication-downloads": "Managed downloads" },
    publicationHint: "Adds an editable publication page layout, not a CMS post. In the Downloads block, attach files you want readers to get.",
  },
  fr: {
    views: "Vues de la galerie de modèles", layouts: "Mises en page", kits: "Kits de sections",
    pick: "Kit de page", include: "Sections à ajouter", add: "Ajouter les sections cochées",
    empty: "Cochez au moins une section.",
    hint: "Ajoute des sections modifiables en fin de page, sans remplacement ni publication. Vérifiez les exemples avant de publier.",
    stale: "La page a changé. Rouvrez la galerie pour vérifier la version actuelle.",
    names: { home: "Accueil", about: "À propos", services: "Services", contact: "Contact", landing: "Page de destination", article: "Article", event: "Événement", publication: "Publication" },
    publication: { "publication-overview": "Présentation", "publication-details": "Informations sur la publication", "publication-downloads": "Téléchargements gérés" },
    publicationHint: "Ajoute une mise en page de publication modifiable, et non un article du CMS. Ajoutez les fichiers à partager dans le bloc Téléchargements.",
  },
} as const;

const choices = Object.keys(pageSectionKits) as PageSectionKit[];
const categories = (kit: PageSectionKit) => pageSectionKits[kit].map(([category]) => category);

export function PageSectionKitTool({ doc, page, latestDoc, onApply, renderPreview }: {
  doc: Doc;
  page: Page;
  latestDoc: () => Doc | null;
  onApply: (doc: Doc) => void;
  renderPreview: (doc: Doc, viewport: "desktop" | "mobile") => ReactNode;
}) {
  const { locale, text } = useText();
  const copy = pageKitCopy[locale];
  const selectId = useId();
  const [originalPage] = useState(page);
  const [kit, setKit] = useState<PageSectionKit>("home");
  const [checked, setChecked] = useState<PageSectionKitPiece[]>(() => categories("home"));
  const [wantPreview, setWantPreview] = useState(false);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [stale, setStale] = useState(false);
  const preview = useMemo(() => wantPreview && planPageSectionKit(doc, page.id, kit, checked),
    [wantPreview, doc, page.id, kit, checked]);
  return <section className="template-gallery" aria-label={copy.kits}>
    <div className="template-gallery-workspace">
      <fieldset className="template-gallery-choices">
        <legend>{copy.include}</legend>
        <div className="template-kit-select">
          <label htmlFor={selectId}>{copy.pick}</label>
          <select id={selectId} value={kit} onChange={event => {
            const next = choices.find(id => id === event.target.value);
            if (next) { setKit(next); setChecked(categories(next)); setStale(false); }
          }}>
            {choices.map(id => <option key={id} value={id}>{copy.names[id]}</option>)}
          </select>
        </div>
        <div className="template-kit-checks">
          {categories(kit).map(category => <label key={category}>
            <input type="checkbox" checked={checked.includes(category)} onChange={event => {
              setChecked(event.target.checked ? [...checked, category] : checked.filter(id => id !== category));
              setStale(false);
            }} />
            {category === "publication-overview" || category === "publication-details" || category === "publication-downloads"
              ? copy.publication[category] : text(`sections.category.${category}`)}
          </label>)}
        </div>
      </fieldset>
      <div className="template-gallery-detail">
        <div className="template-gallery-detail-heading">
          <h3>{page.title}</h3>
          {preview && <div className="template-gallery-devices" role="group" aria-label={text("templateGallery.viewport")}>
            {(["desktop", "mobile"] as const).map(item =>
              <button type="button" key={item} aria-pressed={device === item} onClick={() => setDevice(item)}>
                <Icon name={item === "desktop" ? "desktop" : "phone"} size={14} />
                {text(item === "desktop" ? "templateGallery.desktop" : "templateGallery.mobile")}
              </button>)}
          </div>}
        </div>
        <p className="template-gallery-summary">{copy.hint}{kit === "publication" && <> {copy.publicationHint}</>}</p>
        <button className="template-gallery-preview-toggle" type="button" aria-expanded={Boolean(preview)}
          disabled={!checked.length} onClick={() => setWantPreview(value => !value)}>
          <Icon name={preview ? "back" : "live"} size={14} />
          {text(preview ? "common.close" : "templateGallery.showActual")}
        </button>
        {preview && <figure className="template-gallery-preview is-actual">
          {renderPreview(preview, device)}
          <figcaption>{text("templateGallery.actualCaption")}</figcaption>
        </figure>}
        <div className="template-gallery-apply">
          {!checked.length && <p role="status">{copy.empty}</p>}
          {stale && <p className="section-library-error" role="alert">{copy.stale}</p>}
          <button className="primary" type="button" disabled={!checked.length || stale} onClick={() => {
            const latest = latestDoc();
            const next = latest && applyPageSectionKit(latest, originalPage, kit, checked);
            if (next) onApply(next);
            else setStale(true);
          }}>{copy.add}</button>
        </div>
      </div>
    </div>
  </section>;
}
