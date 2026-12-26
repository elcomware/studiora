import { useCallback, useId, useMemo, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { usePrefs } from "../prefs";
import { Canvas } from "./Canvas";
import { ToolDraftActions } from "./ToolDialog";
import { getNode, setProp, type DNode, type Doc } from "./doc";
import { planParkCtaBody, planParkHeroBody, planRestoreHeldBody } from "./editorTray";
import { changeCtaComposition, ctaCompositionState, type CtaComposition } from "./ctaComposition";
import type { SectionWrite, SectionWriteStatus } from "./trayCommit";
import type { GapInsertion } from "./sectionGap";
import SavedGapSections, { gapLibraryCopy } from "./SavedGapSections";
import { usePaidTools } from "./paidTools";
import { applySectionFrame, insertSection, heroCompositions, sectionCategories, sectionFrames, type FAQMode, type HeroComposition, type HeroBodyEdit, type SectionCategory, type SectionFrame } from "./sectionModel";
import { changeHeroCompositionKeepingAuthoredBody, heroCompositionState, makeSection, sectionPreview } from "./sectionCatalog";
import { isPaidSection, useDesigns } from "./designPack";
import { DesignsNotHere } from "./DesignsNotHere";
import { heroSecondaryDestinations } from "./heroDestinations";
import { HeroExtrasFields } from "./HeroExtrasFields";
import GalleryFields from "./GalleryFields";
import { galleryColumnCounts, galleryLayouts, hasGalleryColumns, readGallery, writeGallery, type GalleryDraft } from "./galleryModel";
import { legacyGallery as untouchedGallery, planLegacyGalleryUpgrade } from "./galleryUpgrade";
import PricingComparisonFields from "./PricingComparisonFields";
import { activePricing, planCounts, pricingIsFrench, readPricing, resizePlans, samplePricing, validPricing } from "./pricingComparison";
import "./section-library.css";

const noSelection = () => {};
const paidWord = { en: "paid", fr: "payant" };
// This copy belongs only to the lazy Section Library.
const galleryUpgradeCopy = {
  en: {
    option: "Use Gallery layouts",
    ready: "Preview a new layout. Applying keeps the photos, captions and links.",
    blocked: "This older gallery has content that cannot be moved safely. Its photos and text will stay as they are.",
  },
  fr: {
    option: "Utiliser les dispositions de galerie",
    ready: "Prévisualisez une disposition en conservant les photos, les légendes et les liens.",
    blocked: "Cette ancienne galerie contient des éléments qui ne peuvent pas être déplacés sans risque. Ses photos et ses textes restent en place.",
  },
};
const ctaCompositionCopy = {
  en: { label: "Call-to-action composition", standard: "Standard", short: "Short",
    locked: "This section has custom slots. You can change its layout without replacing content.", held: "Previous section body" },
  fr: { label: "Composition de l’appel à l’action", standard: "Standard", short: "Courte",
    locked: "Cette section contient des emplacements personnalisés. Vous pouvez changer la disposition sans remplacer le contenu.", held: "Contenu précédent de la section" },
};
type TrayStatus = Exclude<SectionWriteStatus, "committed">;
function heldTitle(node: DNode): string | undefined {
  if (node.props?.text?.trim()) return node.props.text.trim().slice(0, 80);
  for (const child of node.children ?? []) {
    const title = heldTitle(child);
    if (title) return title;
  }
}

export default function SectionLibraryTool({ doc, previewDoc, projectId, pageId, existing, insertAt, onApply, onClose, onOpenHeroPatterns, trayBusy, onCommitTray }: {
  doc: Doc; previewDoc: Doc; projectId: string; pageId: string;
  existing?: { anchor: string; node: DNode; category: SectionCategory; frame: SectionFrame };
  insertAt?: GapInsertion;
  onApply: (plan: (latest: Doc) => { doc: Doc; path?: string } | null) => boolean;
  onClose: () => void;
  onOpenHeroPatterns?: () => void;
  trayBusy: boolean;
  onCommitTray: (original: Doc, proposal: SectionWrite) => Promise<SectionWriteStatus>;
}) {
  const { text, locale } = useText();
  const language = locale === "fr" ? "fr" : "en";
  const galleryCopy = galleryUpgradeCopy[language];
  const ctaCopy = ctaCompositionCopy[language];
  const radioName = useId();
  const [category, setCategory] = useState<SectionCategory>(existing?.category ?? "hero");
  const designs = useDesigns(), { showPaid } = usePrefs(), tools = usePaidTools();
  const sections = designs.state === "ready" ? designs.pack.sections : undefined;
  // Without the finished designs these kinds can be changed, not added.
  const missing = !existing && isPaidSection(category) && designs.state !== "ready" ? designs.state : undefined;
  const [frame, setFrame] = useState<SectionFrame>(existing?.frame ?? "stack");
  const [faqMode, setFAQMode] = useState<FAQMode>(existing?.node.props?.faqMode === "single" ? "single" : "multiple");
  const currentHero = useMemo(() => existing?.category === "hero" ? heroCompositionState(doc, pageId, existing.node) : undefined, [doc, existing, pageId]);
  const [heroComposition, setHeroComposition] = useState<HeroComposition>(() => currentHero?.composition ?? "standard");
  const heroLocked = !!currentHero && !currentHero.replaceable && !currentHero.canKeepBody;
  const changingHero = !!currentHero && !heroLocked && currentHero.composition !== heroComposition;
  const retainingHero = changingHero && currentHero?.canKeepBody;
  const currentCta = useMemo(() => existing?.category === "cta" ? ctaCompositionState(doc, pageId, existing.node) : undefined, [doc, existing, pageId]);
  const [ctaComposition, setCtaComposition] = useState<CtaComposition>(() => currentCta?.composition ?? "standard");
  const ctaLocked = existing?.category === "cta" && !currentCta;
  const changingCta = !!currentCta && currentCta.composition !== ctaComposition;
  const retainingCta = changingCta && currentCta.authoredBody;
  const [heroBadge, setHeroBadge] = useState("");
  const [heroSecondary, setHeroSecondary] = useState("");
  const [originalPricing] = useState(() => readPricing(existing?.node.props?.pricingData));
  const [pricing, setPricing] = useState(() => originalPricing ?? samplePricing(doc, pageId));
  const [planCount, setPlanCount] = useState(pricing.plans.length);
  const pricingActive = category === "pricing" && !missing && (!existing || !!originalPricing);
  const frenchPricing = pricingIsFrench(doc, pageId);
  const pricingData = useMemo(() => {
    if (!pricingActive) return;
    const active = activePricing(pricing, planCount);
    if (validPricing(active)) return JSON.stringify(active);
  }, [pricingActive, pricing, planCount]);
  const [originalGallery] = useState(() => readGallery(existing?.node));
  const [gallery, setGallery] = useState<GalleryDraft>(() => originalGallery ?? { layout: "grid", photos: [] });
  const [galleryUploading, setGalleryUploading] = useState(false);
  const [useLegacyUpgrade, setUseLegacyUpgrade] = useState(false);
  const legacyGallery = existing?.category === "gallery" && !existing.node.props?.galleryLayout;
  const canUpgradeGallery = useMemo(() => legacyGallery && !!existing &&
    !!planLegacyGalleryUpgrade(existing.node, untouchedGallery(doc, pageId), "grid"),
  [legacyGallery, existing, doc, pageId]);
  const upgradingGallery = !!canUpgradeGallery && useLegacyUpgrade;
  const galleryActive = category === "gallery" && !missing && (!existing || !!originalGallery || upgradingGallery);
  const [phone, setPhone] = useState(false);
  const [original, setOriginal] = useState(false);
  const [failed, setFailed] = useState(false);
  const [trayStatus, setTrayStatus] = useState<TrayStatus>();
  const [parkBody, setParkBody] = useState(false);
  const [entryID] = useState(() => "held-" + Array.from(crypto.getRandomValues(new Uint8Array(12)), byte => byte.toString(16).padStart(2, "0")).join(""));
  const activePage = doc.pages?.find(page => page.id === pageId);
  const held = useMemo(() => (doc.editorTray ?? []).filter(entry => entry.pageId === pageId), [doc.editorTray, pageId]);
  const planParking = useCallback((source: Doc) => existing
    ? retainingHero ? planParkHeroBody(source, existing.anchor, existing.node, heroComposition, entryID)
      : retainingCta ? planParkCtaBody(source, existing.anchor, existing.node, entryID) : null
    : null, [existing, retainingHero, retainingCta, heroComposition, entryID]);
  const parking = useMemo(() => planParking(doc), [planParking, doc]);
  const parkSelected = parkBody && !!parking;
  const retentionHint = text(parkSelected ? "sections.parkHeroHint" : parking ? "sections.retainHeroBody" : "sections.trayUnavailable");
  const disableWhileSaving = (node: HTMLElement | null) => { if (node) node.inert = trayBusy; };
  const commit = async (proposal: Doc | null) => {
    setTrayStatus(undefined);
    if (!proposal) { setTrayStatus("changed"); return; }
    const result = await onCommitTray(doc, proposal);
    if (result !== "committed") setTrayStatus(result);
  };
  const secondaryDestinations = category === "hero" && !existing ? heroSecondaryDestinations(doc, pageId) : [];
  const validSecondary = !heroSecondary || secondaryDestinations.some(page => page.id === heroSecondary);
  // The rendered canvas snapshot changes on an edit, not a save receipt.
  // Keep the live Doc for exact tray writes without rebuilding this preview.
  const preview = useMemo(() => {
    if (missing) return;
    const node = existing
      ? { ...existing.node, props: { ...existing.node.props, sectionFrame: frame, ...(category === "faq" ? { faqMode } : {}),
          ...(pricingData ? { pricingData } : {}) } }
      : makeSection(previewDoc, pageId, category, frame, faqMode, heroComposition, { badge: heroBadge, secondaryPage: heroSecondary }, pricingData, galleryActive, sections);
    const proposed = parkSelected ? planParking(previewDoc) : null;
    const parked = proposed && existing ? getNode(proposed, existing.anchor) : undefined;
    const composed = parked ? { ...parked, props: node.props } :
      changingHero ? changeHeroCompositionKeepingAuthoredBody(previewDoc, pageId, node, heroComposition) ?? node :
        changingCta || (!existing && category === "cta" && ctaComposition === "short")
          ? changeCtaComposition(previewDoc, pageId, node, ctaComposition) ?? node : node;
    const arranged = upgradingGallery
      ? planLegacyGalleryUpgrade(composed, untouchedGallery(previewDoc, pageId), gallery.layout)
      : galleryActive ? writeGallery(composed, gallery) : composed;
    return arranged ? sectionPreview(previewDoc, pageId, arranged, original) : undefined;
  }, [missing, sections, previewDoc, pageId, existing, category, frame, faqMode, heroComposition, changingHero, heroBadge, heroSecondary, pricingData, galleryActive, gallery, upgradingGallery, original, parkSelected, planParking, changingCta, ctaComposition]);

  const [source, setSource] = useState<"prefabs" | "saved" | "recent">("prefabs");
  const labels = gapLibraryCopy(locale);
  return <>
    {insertAt && <div className="library-filters" role="group" aria-label={labels.modes}>
      {(["prefabs", "saved", "recent"] as const).map(key => <button className="btn small" type="button"
        key={key} aria-pressed={source === key} disabled={trayBusy} onClick={() => setSource(key)}>{labels[key]}</button>)}
    </div>}
    {source !== "prefabs" && insertAt
      ? <SavedGapSections mode={source} busy={trayBusy} onInsert={itemId => onCommitTray(doc, { itemId, gap: insertAt })} />
      : <div className="section-library">
    <aside className="section-library-options" ref={disableWhileSaving}>
      <label className="section-library-category">
        <span>{text("sections.category")}</span>
        <select disabled={!!existing} value={category} onChange={(event) => {
          const next = sectionCategories.find(key => key === event.target.value);
          if (next && isPaidSection(next) && designs.state === "locked") tools.show("sections");
          else if (next) setCategory(next);
        }}>
          {sectionCategories.filter(key => (key !== "footer" || !!onOpenHeroPatterns || !!existing) && (showPaid || !!existing || !isPaidSection(key) || designs.state !== "locked")).map(key => <option key={key} value={key}>{text(`sections.category.${key}`)}{isPaidSection(key) && designs.state === "locked" && !existing && ` (${paidWord[language]})`}</option>)}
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
          if (next) { setHeroComposition(next); setParkBody(false); setTrayStatus(undefined); }
        }}>
          {heroCompositions.filter(key => key !== "slider" || tools.state !== "hidden" || heroComposition === key).map(key => {
            const closed = key === "slider" && tools.state !== "open" && heroComposition !== key;
            return <option key={key} value={key} disabled={closed}>{text(`sections.heroComposition.${key}`)}{closed && ` (${paidWord[language]})`}</option>;
          })}
        </select>
      </label>}
      {category === "cta" && <label className="section-library-category">
        <span>{ctaCopy.label}</span>
        <select value={ctaComposition} disabled={ctaLocked}
          aria-describedby={ctaLocked || retainingCta ? `${radioName}-custom-cta` : undefined} onChange={event => {
          setCtaComposition(event.target.value === "short" ? "short" : "standard");
          setParkBody(false);
          setTrayStatus(undefined);
        }}>
          <option value="standard">{ctaCopy.standard}</option>
          <option value="short">{ctaCopy.short}</option>
        </select>
      </label>}
      {(ctaLocked || retainingCta) && <p id={`${radioName}-custom-cta`} className="section-library-note">
        {ctaLocked ? ctaCopy.locked : retentionHint}
      </p>}
      {(heroLocked || retainingHero) && <p id={`${radioName}-custom-hero`} className="section-library-note">
        {retainingHero ? retentionHint : text("sections.customHeroBodyProtected")}
      </p>}
      {parking && <label className="section-pricing-check">
        <input type="checkbox" checked={parkSelected} onChange={event => {
          setParkBody(event.target.checked);
          setTrayStatus(undefined);
        }} />
        {text("sections.parkHeroBody")}
      </label>}
      {category === "hero" && !existing && onOpenHeroPatterns && <>
        <button type="button" onClick={onOpenHeroPatterns}>{text("sections.openHeroPatterns")}</button>
        <p className="section-library-note">{text("sections.heroPatternsSeparate")}</p>
      </>}
      {category === "hero" && !existing && <HeroExtrasFields pages={secondaryDestinations}
        value={{ badge: heroBadge, secondaryPage: heroSecondary }}
        onChange={extras => { setHeroBadge(extras.badge ?? ""); setHeroSecondary(extras.secondaryPage ?? ""); }} />}
      {legacyGallery && (canUpgradeGallery ? <>
        <label className="section-pricing-check">
          <input type="checkbox" checked={upgradingGallery} aria-describedby={`${radioName}-gallery-upgrade`}
            onChange={event => { setUseLegacyUpgrade(event.target.checked); setFailed(false); }} />
          {galleryCopy.option}
        </label>
        <p className="section-library-note" id={`${radioName}-gallery-upgrade`}>{galleryCopy.ready}</p>
      </> : <p className="section-library-note">{galleryCopy.blocked}</p>)}
      {galleryActive && <label className="section-library-category">
        <span>{text("sections.galleryLayout")}</span>
        <select value={gallery.layout} onChange={event => {
          const layout = galleryLayouts.find(value => value === event.target.value);
          if (layout) setGallery(value => ({ ...value, layout }));
        }}>
          {galleryLayouts.map(layout => <option key={layout} value={layout}>{text(`sections.galleryLayout.${layout}`)}</option>)}
        </select>
      </label>}
      {galleryActive && !upgradingGallery && hasGalleryColumns(gallery.layout) && <label className="section-library-category">
        <span>{text("sections.galleryColumns")}</span>
        <select value={gallery.columns ?? ""} onChange={event => {
          const columns = galleryColumnCounts.find(value => value === event.target.value);
          if (columns !== undefined) setGallery(value => ({ ...value, columns }));
        }}>
          {galleryColumnCounts.map(count => <option key={count} value={count}>{count || text("sections.galleryColumns.auto")}</option>)}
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
      {!missing && <fieldset className="section-library-frames">
        <legend>{text("sections.layout")}</legend>
        {sectionFrames.map(key => (
          <label className="section-library-frame" key={key}>
            <input type="radio" name={radioName} value={key} checked={key === frame} onChange={() => setFrame(key)} />
            <span><span className="section-library-sketch" data-frame={key} aria-hidden="true"><i /><i /></span>{text(`sections.frame.${key}`)}</span>
          </label>
        ))}
      </fieldset>}
    </aside>
    <div className="section-library-detail">
      {activePage && held.length > 0 && <fieldset className="section-gallery-list" disabled={trayBusy}>
        <legend>{text("sections.privateTray")}</legend>
        <p className="section-library-note">{text("sections.privateTrayHint")}</p>
        <ul className="section-gallery-order">
          {held.map(entry => <li key={entry.id}>
            <span id={`${radioName}-${entry.id}`}>{heldTitle(entry.body) ?? ctaCopy.held}</span>{" "}
            <button type="button" aria-describedby={`${radioName}-${entry.id}`}
              onClick={() => void commit(planRestoreHeldBody(doc, activePage, entry.id))}>{text("sections.restoreHeldBody")}</button>
          </li>)}
        </ul>
      </fieldset>}
      {missing ? <DesignsNotHere what="sections" state={missing} /> : <div ref={disableWhileSaving}>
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
        {galleryActive && !upgradingGallery && <GalleryFields draft={gallery} onChange={setGallery} onBusyChange={setGalleryUploading} />}
        {pricingActive && <PricingComparisonFields pricing={pricing} count={planCount} french={frenchPricing} onChange={setPricing} />}
        {pricingActive && !pricingData && <p className="section-library-error" role="status">{text("sections.pricingIncomplete")}</p>}
        <p className="section-library-note">{text(pricingActive ? "sections.pricingSaveHint" : existing ? "sections.preserve" : "sections.samples")}</p>
      </div>}
      <ToolDraftActions>
        {trayBusy && <p className="section-library-note" role="status">{text("sections.traySaving")}</p>}
        {trayStatus && <p className="section-library-error" role="alert">{text(`sections.tray.${trayStatus}`)}</p>}
        <button type="button" className="primary" disabled={trayBusy || !preview || (galleryActive && (galleryUploading || (!existing && !gallery.photos.length))) || (pricingActive && !pricingData) || (category === "hero" && !existing && !validSecondary)} onClick={() => {
          if (parkSelected && parking && existing) {
            setFailed(false);
            void commit(setProp(parking, existing.anchor, "sectionFrame", frame));
            return;
          }
          setFailed(!onApply(latest => {
            if (existing) {
              const heroBody: HeroBodyEdit | undefined = upgradingGallery
                ? (currentDoc, current) => planLegacyGalleryUpgrade(current, untouchedGallery(currentDoc, pageId), gallery.layout)
                : changingHero ? (currentDoc, current) => changeHeroCompositionKeepingAuthoredBody(currentDoc, pageId, current, heroComposition)
                : changingCta ? (currentDoc, current) => changeCtaComposition(currentDoc, pageId, current, ctaComposition) : undefined;
              const arranged = applySectionFrame(latest, existing.anchor, existing.node, frame, category === "faq" ? faqMode : undefined,
                pricingData, galleryActive && !upgradingGallery ? gallery : undefined, heroBody);
              return arranged ? { doc: arranged } : null;
            }
            const node = makeSection(latest, pageId, category, frame, faqMode, heroComposition, { badge: heroBadge, secondaryPage: heroSecondary }, pricingData, galleryActive, sections);
            const prepared = category === "cta" && ctaComposition === "short"
              ? changeCtaComposition(latest, pageId, node, ctaComposition) ?? node
              : galleryActive ? writeGallery(node, gallery) : node;
            return insertAt ? insertAt.plan(latest, prepared) : insertSection(latest, pageId, prepared);
          }));
        }}>
          {text(existing ? "sections.apply" : "sections.insert")}
        </button>
      </ToolDraftActions>
      {!trayStatus && failed && <p className="section-library-error" role="alert">{text("sections.changed")}</p>}
    </div>
  </div>}
  </>;
}
