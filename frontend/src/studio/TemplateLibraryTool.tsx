import { useMemo, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { usePrefs } from "../prefs";
import { Canvas } from "./Canvas";
import { Icon } from "./icons";
import { useDesigns } from "./designPack";
import { usePaidTools } from "./paidTools";
import { DesignsNotHere } from "./DesignsNotHere";
import type { Doc } from "./doc";
import { applyPageLayout, pageLayoutChoices, type LayoutCopyLabels } from "./pageLayouts";
import { TemplateGallery, type TemplateGalleryChoice } from "./TemplateGallery";
import { PageSectionKitTool, pageKitCopy } from "./PageSectionKitTool";

const noSelection = () => {};

function TemplateCanvas({ doc, pageId, projectId, viewport }: {
  doc: Doc; pageId: string; projectId: string; viewport: "desktop" | "mobile";
}) {
  return <div className="template-live-canvas">
    <Canvas projectID={projectId} previewOnly design={doc} pageId={pageId}
      view="" selected="" issuePaths={[]} width={viewport === "mobile" ? 390 : 1280} onSelect={noSelection} />
  </div>;
}

function ActualPagePreview({ doc, pageId, projectId, choiceId, labels, viewport }: {
  doc: Doc; pageId: string; projectId: string; choiceId: string; labels: LayoutCopyLabels;
  viewport: "desktop" | "mobile";
}) {
  const preview = useMemo(() => applyPageLayout(doc, pageId, choiceId, labels), [doc, pageId, choiceId, labels]);
  return preview ? <TemplateCanvas doc={preview.doc} pageId={pageId} projectId={projectId} viewport={viewport} /> : null;
}

export default function TemplateLibraryTool(props: {
  doc: Doc;
  latestDoc: () => Doc | null;
  projectId: string;
  pageId: string;
  onApply: (doc: Doc) => void;
  onBack: () => void;
}) {
  const designs = useDesigns(), { showPaid } = usePrefs(), tools = usePaidTools();
  const { text, locale } = useText();
  const [showKits, setShowKits] = useState(false);
  const copy = pageKitCopy[locale];
  const { doc, projectId, pageId } = props;
  const labels = useMemo(() => ({
    landing: { name: text("templateGallery.landingName"), description: text("templateGallery.landingHint") },
    editorial: { name: text("templateGallery.editorialName"), description: text("templateGallery.editorialHint") },
    sidebar: { name: text("templateGallery.sidebarName"), description: text("templateGallery.sidebarHint") },
    sidebarPart: text("templateGallery.sidebar"), related: text("templateGallery.related"),
  }), [text]);
  const page = doc.pages?.find((item) => item.id === pageId);
  const choices = useMemo(() => pageLayoutChoices(doc, pageId, labels), [doc, pageId, labels]);
  const parts = useMemo(() => [...(doc.parts ?? []), ...choices.flatMap((choice) => choice.newPart ? [choice.newPart] : [])],
    [choices, doc.parts]);
  // Only an explicit request for a real preview mounts a second iframe.
  // Creating this transient draft does not call SaveDesign or alter Studio's selection/undo state.
  const renderPreview = page ? (choice: TemplateGalleryChoice, viewport: "desktop" | "mobile") => (
    <ActualPagePreview doc={doc} pageId={pageId} projectId={projectId}
      choiceId={choice.id} labels={labels} viewport={viewport} />
  ) : undefined;
  return (<>
    {page && (showPaid || designs.state !== "locked") && <div className="template-gallery-devices template-gallery-heading" role="group" aria-label={copy.views}>
      <button type="button" aria-pressed={!showKits} onClick={() => setShowKits(false)}>{copy.layouts}</button>
      <button type="button" aria-pressed={showKits} title={designs.state === "locked" ? text("ribbon.paid") : undefined}
        onClick={() => designs.state === "locked" ? tools.show("kits") : setShowKits(true)}>{copy.kits}{designs.state === "locked" && <Icon name="lock" size={12} />}</button>
    </div>}
    {page && showKits ? designs.state !== "ready" ? <DesignsNotHere what="kits" state={designs.state} />
      : <PageSectionKitTool designs={designs.pack} doc={doc} page={page} latestDoc={props.latestDoc}
      onApply={props.onApply} renderPreview={(design, viewport) =>
        <TemplateCanvas doc={design} pageId={pageId} projectId={projectId} viewport={viewport} />
      } /> : <TemplateGallery choices={choices} parts={parts} pageName={page?.title}
      onBack={props.onBack} renderPreview={renderPreview} onApply={(id) => {
        const latest = props.latestDoc();
        const result = latest && applyPageLayout(latest, pageId, id, labels);
        if (result) props.onApply(result.doc);
      }}
    />}
  </>);
}
