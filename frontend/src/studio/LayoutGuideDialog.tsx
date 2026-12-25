import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { ToolDialog } from "./ToolDialog";
import { guideLayouts, layoutGuideDevices, validLayoutGuideMargin, type LayoutGuideDevice, type LayoutGuideMargins } from "./layoutGuide";

const fields = {
  desktop: "Desktop margin (px)", tablet: "Tablet margin (px)", mobile: "Mobile margin (px)",
} satisfies Record<LayoutGuideDevice, string>;

export function LayoutGuideDialog({ margins, onClose, onApply }: {
  margins: LayoutGuideMargins;
  onClose: () => void;
  onApply: (margins: LayoutGuideMargins) => void;
}) {
  const { caption, number, text } = useText();
  const id = useId();
  const [draft, setDraft] = useState(() =>
    Object.fromEntries(layoutGuideDevices.map(device => [device, String(margins[device])])) as Record<LayoutGuideDevice, string>,
  );
  const validField = (device: LayoutGuideDevice) =>
    /^\d+$/.test(draft[device]) && validLayoutGuideMargin(Number(draft[device]), guideLayouts[device].width);
  const valid = layoutGuideDevices.every(validField);
  return <ToolDialog title={caption("Layout margins")}
    hint={caption("Set equal left and right margins for this project on this computer.")}
    size="compact" icon="columns" focusId={`${id}-desktop`} onClose={onClose} actions={<>
      <button type="button" onClick={onClose}>{text("common.cancel")}</button>
      <button type="button" className="primary" disabled={!valid} onClick={() => {
        if (valid) onApply(Object.fromEntries(layoutGuideDevices.map(device => [device, Number(draft[device])])) as LayoutGuideMargins);
      }}>{caption("Apply")}</button>
    </>}>
    <div className="settings-form">{layoutGuideDevices.map(device => <div className="field compact" key={device}>
      <label htmlFor={`${id}-${device}`}>{caption(fields[device])}</label>
      <input id={`${id}-${device}`} type="number" inputMode="numeric" min={0}
        max={Math.floor(guideLayouts[device].width / 4)} step={1} value={draft[device]}
        aria-invalid={!validField(device)} aria-describedby={`${id}-${device}-range`}
        onChange={e => setDraft(values => ({ ...values, [device]: e.target.value }))} />
      <small className="muted" id={`${id}-${device}-range`}>0–{number.format(Math.floor(guideLayouts[device].width / 4))} px</small>
    </div>)}</div>
  </ToolDialog>;
}

export default LayoutGuideDialog;
