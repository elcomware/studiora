import { useId, useState } from "react";
import { GridSizePicker } from "./GridSizePicker";
import type { GridSize } from "./gridShape";
import { adaptiveGridText } from "./adaptiveGridText";
import { useText } from "../i18n/InterfaceLanguage";
import { columnLayouts, getNode, parsePath, spec, type Doc } from "./doc";
import type { ContainerPlacement } from "./containerPlacement";
import { insertContainer } from "./containerInsertion";
import { ColumnRatioField } from "./ColumnRatioField";
import { Icon } from "./icons";
import "./container-picker.css";

export function ContainerPicker({ doc, target, columnsOnly, onInsert }: {
  doc: Doc; target: ContainerPlacement | null; columnsOnly: boolean; onInsert: (result: NonNullable<ReturnType<typeof insertContainer>>, choice: string) => void;
}) {
  const { text, caption, locale } = useText();
  const adaptive = adaptiveGridText(locale);
  const [grid, setGrid] = useState(false);
  const gridHint = useId();
  if (!target) return <p>{text("containers.noTarget")}</p>;
  // The dialog constructs optional layouts only after it is opened.
  const onChoose = (choice: string, size?: GridSize) => {
    const result = insertContainer(doc, target, choice, size);
    if (result) onInsert(result, choice);
  };
  const p = parsePath(target.anchor);
  const node = getNode(doc, target.anchor);
  const scopeName = p?.scope === "page" ? doc.pages?.find((x) => x.id === p.id)?.title :
    p?.scope === "template" ? doc.templates?.find((x) => x.id === p.id)?.name :
    doc.parts?.find((x) => x.id === p?.id)?.name;
  const name = node ? [scopeName, caption(spec(node.type)?.label ?? node.type)].filter(Boolean).join(" / ") : scopeName;
  if (grid) return <GridSizePicker onConfirm={(size) => onChoose("grid", size)} onBack={() => setGrid(false)} />;
  return <div className="container-picker">
    <p>{text(target.relation === "inside" ? "containers.inside" :
      target.relation === "after" ? "containers.after" : "containers.end", { name: name ?? "" })}</p>
    {!columnsOnly && <section>
      <h3>{text("containers.structure")}</h3>
      <button type="button" className="container-picker-group" data-container-choice="section" onClick={() => onChoose("section")}>
        <Icon name="part" size={18} />
        <span><strong>{text("containers.section")}</strong><small>{text("containers.sectionHint")}</small></span>
      </button>
    </section>}
    {!columnsOnly && <section>
      <h3>{text("containers.group")}</h3>
      <div className="container-picker-layouts">
        {([
          ["group", "containers.addGroup", "containers.groupHint"],
          ["group-row", "containers.addHorizontalGroup", "containers.horizontalGroupHint"],
          ["group-constrained", "containers.addConstrainedGroup", "containers.constrainedGroupHint"],
          ["group-wrap", "containers.addWrap", "containers.wrapHint"],
        ] as const).map(([id, label, hint]) => (
          <button key={id} type="button" className="container-picker-group" data-container-choice={id} onClick={() => onChoose(id)}>
            <Icon name="group" size={18} />
            <span><strong>{text(label)}</strong><small>{text(hint)}</small></span>
          </button>
        ))}
        <button type="button" className="container-picker-group" data-container-choice="adaptive-grid" onClick={() => onChoose("adaptive-grid")}>
          <Icon name="table" size={18} />
          <span><strong>{adaptive.title}</strong><small>{adaptive.hint}</small></span>
        </button>
        <div className="container-picker-grid-choice">
          <button type="button" className="container-picker-group" data-container-choice="grid"
            aria-describedby={gridHint} onClick={() => setGrid(true)}>
            <Icon name="table" size={18} />
            <strong>{text("containers.addGrid")}</strong>
          </button>
          <small id={gridHint}>{text("containers.gridHint")}</small>
        </div>
      </div>
    </section>}
    <section>
      <h3>{text("containers.columns")}</h3>
      <p>{text("containers.columnsHint")}</p>
      <div className="container-picker-layouts">
        {columnLayouts.map(({ id, label, widths }) => (
          <button type="button" key={id} data-container-choice={id} onClick={() => onChoose(id)}>
            <span className="container-picker-diagram" aria-hidden="true">
              {widths.map((width, i) => <span key={i} style={{ flexGrow: width ? parseFloat(width) : 1 }} />)}
            </span>
            {text("containers.addLayout", { layout: caption(label) })}
          </button>
        ))}
      </div>
      <ColumnRatioField adding onApply={onChoose} />
    </section>
  </div>;
}

export default ContainerPicker;
