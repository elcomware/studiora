import { useRef, useState } from "react";
import { imageBehindText } from "./imageBehindText";
import { useText } from "../i18n/InterfaceLanguage";
import { imageTextModes, imageTextShares, type ImageTextMode } from "./imageTextModel";
import "./image-text-layout.css";

const labels: Record<ImageTextMode, string> = {
  left: "Image left", right: "Image right", top: "Image above", bottom: "Image below",
  behind: "Image behind", overlap: "Image overlapping", wrap: "Text wraps image",
};

// Each drawing distinguishes the image rectangle from the editable text
// lines. Buttons retain full translated labels and visible keyboard focus.
const diagrams: Record<ImageTextMode, [number, number, number, number, number, number, number]> = {
  left: [1, 2, 9, 14, 13, 5, 10],
  right: [14, 2, 9, 14, 1, 5, 10],
  top: [1, 1, 22, 7, 1, 10, 21],
  bottom: [1, 10, 22, 7, 1, 2, 21],
  behind: [1, 1, 22, 16, 5, 6, 13],
  overlap: [1, 1, 15, 12, 10, 8, 13],
  wrap: [1, 1, 8, 9, 12, 3, 10],
};
function Diagram({ mode }: { mode: ImageTextMode }) {
  const [x, y, width, height, tx, ty, length] = diagrams[mode];
  return <svg width="24" height="18" viewBox="0 0 24 18" aria-hidden="true">
    <rect x={x} y={y} width={width} height={height} rx="1" fill="currentColor" fillOpacity=".2" stroke="currentColor" strokeWidth="1" />
    <path d={`M${tx} ${ty}h${length}m-${length} 3h${length * .8}m-${length * .8} 3h${length * .6}`}
      fill="none" stroke="currentColor" strokeWidth="1.4" />
    {mode === "wrap" && <path d="M1 14h21m-21 3h16" fill="none" stroke="currentColor" strokeWidth="1.4" />}
  </svg>;
}

type BehindChange = "imageTextTreatment" | "imageTextOpacity" | "imageTextSide" | "imageTextFocal";
type BehindFields = Partial<Record<BehindChange, string>>;
const choicesForBehind = {
  imageTextTreatment: ["", "plain", "frosted"],
  imageTextOpacity: ["", "85", "90", "95", "100"],
  imageTextSide: ["", "start", "center", "end"],
  imageTextFocal: ["", "center", "top-left", "top", "top-right", "left", "right", "bottom-left", "bottom", "bottom-right"],
} as const;

export function ImageTextLayout({ mode, share, onMode, onShare, behind = {}, onBehind, outerEdge, alternate, continuation }: {
  mode: ImageTextMode; share: number; onMode: (mode: ImageTextMode) => void; onShare: (share: number) => void;
  behind?: BehindFields; onBehind: (key: BehindChange, value: string) => void;
  outerEdge?: { fullWidth: boolean; enabled: boolean; onFullWidth: () => void; onToggle: (value: boolean) => void };
  alternate?: { count: number; needsChange: boolean; apply: () => void };
  continuation?: { enabled: boolean; toggle: () => void };
}) {
  const { caption, text, locale } = useText();
  const labelsBehind = imageBehindText(locale);
  const choices = useRef<HTMLDivElement>(null);
  const pointer = useRef(false);
  const [drag, setDrag] = useState<number>();
  const usesShare = ["left", "right", "overlap", "wrap"].includes(mode);
  const cancel = () => { pointer.current = false; setDrag(undefined); };
  return <section className="image-text-layout" role="group" aria-label={caption("Image and text layout")}>
    <span className="image-text-layout-title">{caption("Image and text layout")}</span>
    <div className="image-text-modes" ref={choices} onKeyDown={(event) => {
      const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
      if (!keys.includes(event.key)) return;
      const buttons = [...(choices.current?.querySelectorAll("button") ?? [])];
      const index = buttons.indexOf(event.target as HTMLButtonElement);
      if (index < 0) return;
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 :
        (index + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next]?.focus();
    }}>
      {imageTextModes.map((option) => <button type="button" key={option} title={caption(labels[option])}
        aria-label={caption(labels[option])} aria-pressed={mode === option} tabIndex={mode === option ? 0 : -1}
        onClick={() => onMode(option)}><Diagram mode={option} /></button>)}
    </div>
    {mode !== "behind" && <div className="image-text-ratio" title={usesShare ? undefined : caption("This layout does not divide the width")}>
      {imageTextShares.map((option) => <button type="button" key={option} aria-pressed={usesShare && share === option} disabled={!usesShare}
        onClick={() => onShare(option)}>{option}/{100 - option}</button>)}
      <label className="image-text-slider">
        <span className="sr-only">{caption("Image share")}</span>
        <input type="range" min={30} max={70} step={1} value={drag ?? share}
          disabled={!usesShare} aria-valuetext={`${drag ?? share}%`}
          onPointerDown={() => { pointer.current = true; }}
          onChange={(event) => {
            const next = event.currentTarget.valueAsNumber;
            if (pointer.current) setDrag(next); else onShare(next);
          }}
          onPointerUp={(event) => { if (pointer.current) onShare(event.currentTarget.valueAsNumber); cancel(); }}
          onPointerCancel={cancel} onBlur={cancel} />
        <output aria-hidden="true">{drag ?? share}%</output>
      </label>
    </div>}
    {(mode === "left" || mode === "right") && outerEdge && <div className="image-text-outer-edge">
      <label title={text("imageBleed.boundaryHint")}>
        <input type="checkbox" disabled={!outerEdge.fullWidth} checked={outerEdge.enabled && outerEdge.fullWidth}
          onChange={event => outerEdge.onToggle(event.target.checked)} />
        {text("imageBleed.toOuterEdge")}
      </label>
      {!outerEdge.fullWidth && <button type="button" onClick={outerEdge.onFullWidth}>{text("imageBleed.fullWidth")}</button>}
    </div>}
    {alternate && <button type="button" disabled={!alternate.needsChange}
      aria-label={text("imageAlternate.applyTo", { count: alternate.count })}
      title={text(alternate.needsChange ? "imageAlternate.hint" : "imageAlternate.ready")}
      onClick={alternate.apply}>{text("imageAlternate.action")}</button>}
    {continuation && <button type="button" aria-pressed={continuation.enabled}
      title={text("imageAlternate.keepHint")}
      onClick={continuation.toggle}>{text("imageAlternate.keep")}</button>}
    {mode === "behind" && <div className="image-text-behind-settings" role="group" aria-label={labelsBehind.title}>
      <label>{labelsBehind.treatment}
        <select value={behind.imageTextTreatment ?? ""} onChange={event => onBehind("imageTextTreatment", event.target.value)}>
          {choicesForBehind.imageTextTreatment.map(value => <option key={value} value={value}>{labelsBehind[`treatment.${value || "panel"}`]}</option>)}
        </select>
      </label>
      <label>{labelsBehind[behind.imageTextTreatment === "plain" ? "scrimOpacity" : "opacity"]}
        <select value={behind.imageTextOpacity ?? ""} onChange={event => onBehind("imageTextOpacity", event.target.value)}>
          {choicesForBehind.imageTextOpacity.map(value => <option key={value} value={value}>{value ? `${value}%` : labelsBehind.defaultOpacity}</option>)}
        </select>
      </label>
      <label>{labelsBehind.side}
        <select value={behind.imageTextSide ?? ""} onChange={event => onBehind("imageTextSide", event.target.value)}>
          {choicesForBehind.imageTextSide.map(value => <option key={value} value={value}>{labelsBehind[`side.${value || "default"}`]}</option>)}
        </select>
      </label>
      <label>{labelsBehind.focal}
        <select value={behind.imageTextFocal ?? ""} onChange={event => onBehind("imageTextFocal", event.target.value)}>
          {choicesForBehind.imageTextFocal.map(value => <option key={value} value={value}>{labelsBehind[`focal.${value || "original"}`]}</option>)}
        </select>
      </label>
    </div>}
  </section>;
}

export default ImageTextLayout;
