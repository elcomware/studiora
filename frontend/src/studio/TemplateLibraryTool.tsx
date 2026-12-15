import { useMemo } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Canvas } from "./Canvas";
import type { Doc } from "./doc";
import { applyPageLayout, pageLayoutChoices, type LayoutCopyLabels } from "./pageLayouts";
import { TemplateGallery, type TemplateGalleryChoice } from "./TemplateGallery";

const noSelection = () => {};

function ActualPagePreview({ doc, pageId, projectId, choiceId, labels, viewport }: {
  doc: Doc; pageId: string; projectId: string; choiceId: string; labels: LayoutCopyLabels;
  viewport: "desktop" | "mobile";
}) {
  const preview = useMemo(() => applyPageLayout(doc, pageId, choiceId, labels), [doc, pageId, choiceId, labels]);
  if (!preview) return null;
  return <div className="template-live-canvas">
    <Canvas projectID={projectId} previewOnly design={preview.doc} pageId={pageId}
      view="" selected="" issuePaths={[]} width={viewport === "mobile" ? 390 : 1280} onSelect={noSelection} />
  </div>;
}

export default function TemplateLibraryTool(props: {
  doc: Doc;
  latestDoc: () => Doc | null;
  projectId: string;
  pageId: string;
  onApply: (doc: Doc) => void;
  onBack: () => void;
}) {
  const { text } = useText();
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
  return (
    <TemplateGallery choices={choices} parts={parts} pageName={page?.title}
      onBack={props.onBack} renderPreview={renderPreview} onApply={(id) => {
        const latest = props.latestDoc();
        const result = latest && applyPageLayout(latest, pageId, id, labels);
        if (result) props.onApply(result.doc);
      }}
    />
  );
}
