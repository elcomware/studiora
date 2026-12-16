import { useId, useMemo, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Canvas } from "./Canvas";
import { ToolDraftActions } from "./ToolDialog";
import type { DNode, Doc } from "./doc";
import { heroCompositions, sectionCategories, sectionFrames, type FAQMode, type HeroComposition, type HeroBodyEdit, type SectionCategory, type SectionFrame } from "./sectionModel";
import { changeHeroCompositionKeepingAuthoredBody, heroCompositionState, heroSecondaryDestinations, makeSection, sectionPreview } from "./sectionCatalog";
import GalleryFields from "./GalleryFields";
import { galleryLayouts, readGallery, writeGallery, type GalleryDraft } from "./galleryModel";
import PricingComparisonFields from "./PricingComparisonFields";
import { activePricing, planCounts, pricingIsFrench, readPricing, resizePlans, samplePricing, validPricing } from "./pricingComparison";
import "./section-library.css";

const noSelection = () => {};

export default function SectionLibraryTool({ doc, projectId, pageId, existing, onApply, onClose, onOpenHeroPatterns }: {
  doc: Doc; projectId: string; pageId: string;
  existing?: { node: DNode; category: SectionCategory; frame: SectionFrame };
  onApply: (frame: SectionFrame, create: (latest: Doc) => DNode, faqMode?: FAQMode, pricingData?: string, gallery?: GalleryDraft, heroBody?: HeroBodyEdit) => boolean;
  onClose: () => void;
  onOpenHeroPatterns: () => void;
}) {
  const { text } = useText();
  const radioName = useId();
  const [category, setCategory] = useState<SectionCategory>(existing?.category ?? "hero");
  const [frame, setFrame] = useState<SectionFrame>(existing?.frame ?? "stack");
  const [faqMode, setFAQMode] = useState<FAQMode>(existing?.node.props?.faqMode === "single" ? "single" : "multiple");
  const currentHero = useMemo(() => existing?.category === "hero" ? heroCompositionState(doc, pageId, existing.node) : undefined, [doc, existing, pageId]);
  const [heroComposition, setHeroComposition] = useState<HeroComposition>(() => currentHero?.composition ?? "standard");
  const heroLocked = !!currentHero && !currentHero.replaceable && !currentHero.canKeepBody;
  const changingHero = !!currentHero && !heroLocked && currentHero.composition !== heroComposition;
  const retainingHero = changingHero && currentHero?.canKeepBody;
  const [heroBadge, setHeroBadge] = useState("");
  const [heroSecondary, setHeroSecondary] = useState("");
  const [originalPricing] = useState(() => readPricing(existing?.node.props?.pricingData));
  const [pricing, setPricing] = useState(() => originalPricing ?? samplePricing(doc, pageId));
  const [planCount, setPlanCount] = useState(pricing.plans.length);
  const pricingActive = category === "pricing" && (!existing || !!originalPricing);
  const frenchPricing = pricingIsFrench(doc, pageId);
  const pricingData = useMemo(() => {
    if (!pricingActive) return;
    const active = activePricing(pricing, planCount);
    if (validPricing(active)) return JSON.stringify(active);
  }, [pricingActive, pricing, planCount]);
  const [originalGallery] = useState(() => readGallery(existing?.node));
  const [gallery, setGallery] = useState<GalleryDraft>(() => originalGallery ?? { layout: "grid", photos: [] });
  const galleryActive = category === "gallery" && (!existing || !!originalGallery);
  const [phone, setPhone] = useState(false);
  const [original, setOriginal] = useState(false);
  const [failed, setFailed] = useState(false);
  const secondaryDestinations = category === "hero" && !existing ? heroSecondaryDestinations(doc, pageId) : [];
  const validSecondary = !heroSecondary || secondaryDestinations.some(page => page.id === heroSecondary);
  const preview = useMemo(() => {
    const node = existing
      ? { ...existing.node, props: { ...existing.node.props, sectionFrame: frame, ...(category === "faq" ? { faqMode } : {}),
          ...(pricingData ? { pricingData } : {}) } }
      : makeSection(doc, pageId, category, frame, faqMode, heroComposition, { badge: heroBadge, secondaryPage: heroSecondary }, pricingData, galleryActive);
    const composed = changingHero ? changeHeroCompositionKeepingAuthoredBody(doc, pageId, node, heroComposition) ?? node : node;
    return sectionPreview(doc, pageId, galleryActive ? writeGallery(composed, gallery) : composed, original);
  }, [doc, pageId, existing, category, frame, faqMode, heroComposition, changingHero, heroBadge, heroSecondary, pricingData, galleryActive, gallery, original]);

  return <div className="section-library">
    <aside className="section-library-options">
      <label className="section-library-category">
        <span>{text("sections.category")}</span>
        <select disabled={!!existing} value={category} onChange={(event) => {
          const next = sectionCategories.find(key => key === event.target.value);
          if (next) setCategory(next);
        }}>
          {sectionCategories.map(key => <option key={key} value={key}>{text(`sections.category.${key}`)}</option>)}
        </select>
      </label>
      {category === "faq" && <label className="section-library-category">
        <span>{text("sections.faqBehavior")}</span>
        <select value={faqMode} onChange={event => setFAQMode(event.target.value === "single" ? "single" : "multiple")}>
          <option value="multiple">{text("sections.faqMultiple")}</option>
          <option value="single">{text("sections.faqSingle")}</option>
        </select>
      </label>}
      {category === "hero" && <label className="section-library-category">
        <span>{text("sections.heroComposition")}</span>
        <select value={heroComposition} disabled={heroLocked}
          aria-describedby={heroLocked || retainingHero ? `${radioName}-custom-hero` : undefined} onChange={event => {
          const next = heroCompositions.find(key => key === event.target.value);
          if (next) setHeroComposition(next);
        }}>
          {heroCompositions.map(key => <option key={key} value={key}>{text(`sections.heroComposition.${key}`)}</option>)}
        </select>
      </label>}
      {(heroLocked || retainingHero) && <p id={`${radioName}-custom-hero`} className="section-library-note">
        {text(retainingHero ? "sections.retainHeroBody" : "sections.customHeroBodyProtected")}
      </p>}
      {category === "hero" && !existing && <>
        <button type="button" onClick={onOpenHeroPatterns}>{text("sections.openHeroPatterns")}</button>
        <p className="section-library-note">{text("sections.heroPatternsSeparate")}</p>
      </>}
      {category === "hero" && !existing && <details className="section-library-hero-extras">
        <summary>{text("sections.heroExtras")}</summary>
        <label className="section-library-category">
          <span>{text("sections.heroBadge")}</span>
          <input type="text" value={heroBadge} maxLength={48} onChange={event => setHeroBadge(event.target.value)} />
        </label>
        <label className="section-library-category">
          <span>{text("sections.heroSecondary")}</span>
          <select value={validSecondary ? heroSecondary : ""} onChange={event => setHeroSecondary(event.target.value)}>
            <option value="">{text("sections.heroNoSecondary")}</option>
            {secondaryDestinations.map(page => <option key={page.id} value={page.id}>{page.title}</option>)}
          </select>
        </label>
        {!validSecondary && <p className="section-library-error" role="alert">
          {text("sections.heroSecondaryChanged")}{" "}
          <button type="button" onClick={() => setHeroSecondary("")}>{text("sections.heroNoSecondary")}</button>
        </p>}
      </details>}
      {galleryActive && <label className="section-library-category">
        <span>{text("sections.galleryLayout")}</span>
        <select value={gallery.layout} onChange={event => {
          const layout = galleryLayouts.find(value => value === event.target.value);
          if (layout) setGallery(value => ({ ...value, layout }));
        }}>
          {galleryLayouts.map(layout => <option key={layout} value={layout}>{text(`sections.galleryLayout.${layout}`)}</option>)}
        </select>
      </label>}
      {pricingActive && <label className="section-library-category">
        <span>{text("sections.pricingCount")}</span>
        <select value={planCount} onChange={event => {
          const count = Number(event.target.value);
          if (planCounts.some(n => n === count)) {
            setPricing(value => resizePlans(value, count, frenchPricing));
            setPlanCount(count);
          }
        }}>
          {planCounts.map(n => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>}
      {pricingActive && originalPricing && planCount < originalPricing.plans.length &&
        <p className="section-pricing-hint">{text("sections.pricingTrim")}</p>}
      <fieldset className="section-library-frames">
        <legend>{text("sections.layout")}</legend>
        {sectionFrames.map(key => (
          <label className="section-library-frame" key={key}>
            <input type="radio" name={radioName} value={key} checked={key === frame} onChange={() => setFrame(key)} />
            <span><span className="section-library-sketch" data-frame={key} aria-hidden="true"><i /><i /></span>{text(`sections.frame.${key}`)}</span>
          </label>
        ))}
      </fieldset>
    </aside>
    <div className="section-library-detail">
      <div className="section-library-toolbar">
        <strong>{text(`sections.category.${category}`)}</strong>
        <div className="section-library-preview-controls">
          <button type="button" aria-pressed={!phone} onClick={() => setPhone(false)}>{text("sections.desktop")}</button>
          <button type="button" aria-pressed={phone} onClick={() => setPhone(true)}>{text("sections.phone")}</button>
          <button type="button" aria-pressed={original} onClick={() => setOriginal(v => !v)}>{text("sections.original")}</button>
        </div>
      </div>
      <div className="section-library-preview">
        {preview && <Canvas projectID={projectId} previewOnly previewLabel={text("sections.preview")} design={preview} pageId={pageId} view="" selected=""
          issuePaths={[]} width={phone ? 390 : 1280} onSelect={noSelection} onKeyDown={event => {
            // Escape in the frame does not reach the containing dialog.
            if (event.key === "Escape" && !event.isComposing) {
              event.preventDefault();
              event.stopPropagation();
              onClose();
            }
          }} />}
      </div>
      {galleryActive && <GalleryFields draft={gallery} onChange={setGallery} />}
      {pricingActive && <PricingComparisonFields pricing={pricing} count={planCount} french={frenchPricing} onChange={setPricing} />}
      {pricingActive && !pricingData && <p className="section-library-error" role="status">{text("sections.pricingIncomplete")}</p>}
      <p className="section-library-note">{text(pricingActive ? "sections.pricingSaveHint" : existing ? "sections.preserve" : "sections.samples")}</p>
      <ToolDraftActions>
        <button type="button" className="primary" disabled={!preview || (galleryActive && !existing && !gallery.photos.length) || (pricingActive && !pricingData) || (category === "hero" && !existing && !validSecondary)} onClick={() => setFailed(!onApply(frame,
          latest => {
            const node = makeSection(latest, pageId, category, frame, faqMode, heroComposition, { badge: heroBadge, secondaryPage: heroSecondary }, pricingData, galleryActive);
            return galleryActive ? writeGallery(node, gallery) : node;
          }, category === "faq" ? faqMode : undefined, pricingData, galleryActive ? gallery : undefined, changingHero
            ? (latest, current) => changeHeroCompositionKeepingAuthoredBody(latest, pageId, current, heroComposition) : undefined))}>
          {text(existing ? "sections.apply" : "sections.insert")}
        </button>
      </ToolDraftActions>
      {failed && <p className="section-library-error" role="alert">{text("sections.changed")}</p>}
    </div>
  </div>;
}
