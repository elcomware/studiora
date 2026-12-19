import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Canvas } from "./Canvas";
import { formatPath, type Doc } from "./doc";
import { inspectWrapper, reviewedWrapperChange } from "./pageHealthReview";
import "./page-health.css";

const noSelection = () => {};
type Review = NonNullable<ReturnType<typeof inspectWrapper>>;
type Side = "before" | "after";

function Comparison({ review, doc, pageId, projectId, latest, onApply, onCancel }: {
  review: Review; doc: Doc; pageId: string; projectId: string; latest: () => Doc | null;
  onApply: (doc: Doc, path: string) => void; onCancel: () => void;
}) {
  const { text } = useText();
  const widthControl = useRef<HTMLSelectElement>(null);
  useLayoutEffect(() => { widthControl.current?.focus(); }, []);
  const [width, setWidth] = useState(390);
  const [side, setSide] = useState<Side>("before");
  const [seen, setSeen] = useState<ReadonlySet<string>>(() => new Set());
  const armed = seen.has(`${width}-before`) && seen.has(`${width}-after`);
  const record = () => setSeen(old => {
    const key = `${width}-${side}`;
    return old.has(key) ? old : new Set([...old, key]);
  });
  const apply = () => {
    const live = latest();
    const next = armed && live ? reviewedWrapperChange(live, review) : null;
    if (next) onApply(next.doc, next.path);
    onCancel();
  };
  return <>
    <p className="muted small">{text("pageHealth.reflow")}</p>
    <div className="tool-row page-health-controls">
      <label>{text("pageHealth.width")} <select ref={widthControl} value={width} onChange={event => setWidth(Number(event.target.value))}>
        <option value={390}>390 px</option><option value={768}>768 px</option><option value={1280}>1280 px</option>
      </select></label>
      <button type="button" aria-pressed={side === "before"} onClick={() => setSide("before")}>{text("pageHealth.before")}</button>
      <button type="button" aria-pressed={side === "after"} onClick={() => setSide("after")}>{text("pageHealth.after")}</button>
    </div>
    <div className="page-health-preview">
      <Canvas key={width} projectID={projectId} pageId={pageId} view="" selected="" issuePaths={[]}
        design={side === "before" ? doc : review.draft} width={width} previewOnly
        previewLabel={text(side === "before" ? "pageHealth.before" : "pageHealth.after")}
        onSelect={noSelection} onPreviewReady={record} />
    </div>
    <div className="tool-row page-health-controls">
      <button type="button" onClick={onCancel}>{text("common.cancel")}</button>
      <button type="button" className="primary" disabled={!armed} onClick={apply}>{text("pageHealth.apply")}</button>
    </div>
  </>;
}

export default function PageHealth(props: {
  doc: Doc; pageId: string; projectId: string; latest: () => Doc | null;
  onApply: (doc: Doc, path: string) => void;
}) {
  const { doc, pageId } = props;
  const { text } = useText();
  const candidate = useMemo(() => {
    const nodes = doc.pages?.find(page => page.id === pageId)?.nodes ?? [];
    for (let i = 0; i < nodes.length; i++) {
      if (nodes[i].type !== "group") continue;
      const review = inspectWrapper(doc, formatPath({ scope: "page", id: pageId, indexes: [i] }));
      if (review) return review;
    }
    return null;
  }, [doc, pageId]);
  const [review, setReview] = useState<Review | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const closeReview = () => {
    setReview(null);
    requestAnimationFrame(() => trigger.current?.focus());
  };
  if (!candidate) return null;
  return <section className="page-settings-form" aria-label={text("pageHealth.title")}>
    <strong>{text("pageHealth.title")}</strong>
    {review === candidate
      ? <Comparison {...props} review={review} onCancel={closeReview} />
      : <div className="tool-row"><button ref={trigger} type="button" onClick={() => setReview(candidate)}>{text("pageHealth.review")}</button></div>}
  </section>;
}
