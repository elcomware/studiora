import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import type { Message } from "../i18n/messages";
import { Icon, type IconName } from "./icons";
import { arrangementOf, crossAlignments, scopeValue, supportsItemAlignment } from "./boxAlignment";
import { spec, type DNode } from "./doc";
import type { Device } from "./styles";

type Choice = readonly [value: string, label: Message, icon: IconName];
const horizontal: readonly Choice[] = [
  ["start", "alignment.start", "alignLeft"], ["center", "alignment.center", "alignCenter"],
  ["end", "alignment.end", "alignRight"], ["stretch", "alignment.stretch", "width"],
];
const vertical: readonly Choice[] = [
  ["start", "alignment.top", "rowAbove"], ["center", "alignment.middle", "alignCenter"],
  ["end", "alignment.bottom", "rowBelow"], ["stretch", "alignment.stretch", "height"],
];

function AlignmentButtons({ label, choices, value, onChange }: {
  label: string; choices: readonly Choice[]; value: string; onChange: (value: string) => void;
}) {
  const { text } = useText();
  const id = useId();
  return <div className="field">
    <span id={id}>{label}</span>
    <div className="box-alignment-buttons" role="group" aria-labelledby={id}>
      {choices.map(([choice, name, icon]) => (
        <button key={choice} type="button" aria-pressed={value === choice} aria-label={text(name)} title={text(name)}
          onClick={() => onChange(choice)}><Icon name={icon} size={14} /></button>
      ))}
    </div>
  </div>;
}

export function ItemAlignmentControls({ node, device, arrangement, onSet }: {
  node: DNode; device: Device; arrangement: "row" | "stack"; onSet: (value: string) => void;
}) {
  const { text } = useText();
  const choices = [...(arrangement === "row" ? vertical : horizontal),
    ["auto", "alignment.followParent", "forward"] as const, ["", "alignment.reset", "history"] as const];
  return <AlignmentButtons label={text("alignment.itemChoice")} choices={choices}
    value={scopeValue(node, "alignSelf", device)} onChange={onSet} />;
}

export function BoxAlignmentControls({ node, device, onSet, onSetItems }: {
  node: DNode; device: Device; onSet: (key: string, value: string) => void;
  onSetItems: (picked: readonly DNode[], value: string) => void;
}) {
  const { text, caption, number } = useText();
  const id = useId();
  const [picked, setPicked] = useState<DNode[]>([]);
  const [choice, setChoice] = useState("");
  const arrangement = arrangementOf(node, device);
  if (!arrangement) return null;
  const row = arrangement === "row";
  const children = (node.children ?? []).flatMap((child, index) =>
    supportsItemAlignment(child.type) ? [{ child, index }] : []);
  const current = picked.filter((child) => children.some((item) => child === item.child));
  const cross = [...(row ? vertical : horizontal), ["", "alignment.reset", "history"] as const];
  const distribution = [
    ...(row ? horizontal : vertical).slice(0, 3),
    ["space-between", "alignment.between", row ? "width" : "height"] as const,
    ["", "alignment.reset", "history"] as const,
  ];
  return <>
    {node.type === "group" && <AlignmentButtons label={text(row ? "alignment.distributeAcross" : "alignment.distributeDown")}
      choices={distribution} value={scopeValue(node, "justify", device)} onChange={(v) => onSet("justify", v)} />}
    <AlignmentButtons label={text(row ? "alignment.alignVertical" : "alignment.alignHorizontal")}
      choices={cross} value={scopeValue(node, "alignItems", device)} onChange={(v) => onSet("alignItems", v)} />
    {children.length > 0 && <details className="box-alignment-subset">
      <summary>{text("alignment.selectedItems")}</summary>
      <fieldset className="box-alignment-items">
        <legend>{text("alignment.selectedItems")}</legend>
        {children.map(({ child, index }) => (
          <label key={index}>
            <input type="checkbox" checked={current.includes(child)}
              onChange={() => setPicked(current.includes(child) ? current.filter((n) => n !== child) : [...current, child])} />
            <span>{number.format(index + 1)}. {caption(spec(child.type)?.label ?? child.type)}{child.props?.text ? ` · ${child.props.text}` : ""}</span>
          </label>
        ))}
      </fieldset>
      <label htmlFor={id}>{text("alignment.itemChoice")}</label>
      <select id={id} value={choice} onChange={(e) => setChoice(e.target.value)}>
        <option value="">{text("alignment.reset")}</option>
        <option value="auto">{text("alignment.followParent")}</option>
        {(row ? vertical : horizontal).filter(([v]) => (crossAlignments as readonly string[]).includes(v))
          .map(([v, name]) => <option key={v} value={v}>{text(name)}</option>)}
      </select>
      <button type="button" disabled={current.length === 0} onClick={() => {
        onSetItems(current, choice);
        setPicked([]);
      }}>{text("alignment.applyItems", { count: number.format(current.length) })}</button>
    </details>}
  </>;
}
