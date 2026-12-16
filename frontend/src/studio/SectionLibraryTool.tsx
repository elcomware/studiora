import { useId, useMemo, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Canvas } from "./Canvas";
import type { DNode, Doc } from "./doc";
import { sectionCategories, sectionFrames, type FAQMode, type SectionCategory, type SectionFrame } from "./sectionModel";
import { makeSection, sectionPreview } from "./sectionCatalog";
import "./section-library.css";

const noSelection = () => {};

export default function SectionLibraryTool({ doc, projectId, pageId, existing, onApply, onClose }: {
  doc: Doc; projectId: string; pageId: string;
  existing?: { node: DNode; category: SectionCategory; frame: SectionFrame };
  onApply: (frame: SectionFrame, create: (latest: Doc) => DNode, faqMode?: FAQMode) => boolean;
  onClose: () => void;
}) {
  const { text } = useText();
  const radioName = useId();
  const [category, setCategory] = useState<SectionCategory>(existing?.category ?? "hero");
  const [frame, setFrame] = useState<SectionFrame>(existing?.frame ?? "stack");
  const [faqMode, setFAQMode] = useState<FAQMode>(existing?.node.props?.faqMode === "single" ? "single" : "multiple");
  const [phone, setPhone] = useState(false);
  const [original, setOriginal] = useState(false);
  const [failed, setFailed] = useState(false);
  const preview = useMemo(() => {
    const node = existing
      ? { ...existing.node, props: { ...existing.node.props, sectionFrame: frame, ...(category === "faq" ? { faqMode } : {}) } }
      : makeSection(doc, pageId, category, frame, faqMode);
    return sectionPreview(doc, pageId, node, original);
  }, [doc, pageId, existing, category, frame, faqMode, original]);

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
      <div className="section-library-actions">
        <p>{text(existing ? "sections.preserve" : "sections.samples")}</p>
        <button type="button" className="primary" disabled={!preview} onClick={() => setFailed(!onApply(frame,
          latest => makeSection(latest, pageId, category, frame, faqMode), category === "faq" ? faqMode : undefined))}>
          {text(existing ? "sections.apply" : "sections.insert")}
        </button>
      </div>
      {failed && <p className="section-library-error" role="alert">{text("sections.changed")}</p>}
    </div>
  </div>;
}
