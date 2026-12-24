import { useLayoutEffect, useRef, useState } from "react";
import { GridSizePicker } from "./GridSizePicker";
import type { GridSize } from "./gridShape";
import { adaptiveGridText } from "./adaptiveGridText";
import { useText } from "../i18n/InterfaceLanguage";
import { columnLayouts, getNode, parsePath, spec, type Doc } from "./doc";
import type { ContainerPlacement } from "./containerPlacement";
import { insertContainer } from "./containerInsertion";
import { ColumnRatioField } from "./ColumnRatioField";
import "./container-picker.css";

// Each structure is drawn as the boxes it makes: x, y, width, height on a
// 36×24 page, so that similar groups can be told apart at a glance.
const pictures = {
  section: [[1, 6, 34, 12]],
  group: [[5, 3, 26, 4], [5, 10, 26, 4], [5, 17, 26, 4]],
  "group-row": [[3, 7, 8, 10], [14, 7, 8, 10], [25, 7, 8, 10]],
  "group-constrained": [[11, 3, 14, 4], [11, 10, 14, 4], [11, 17, 14, 4]],
  "group-wrap": [[3, 3, 12, 7], [18, 3, 7, 7], [28, 3, 5, 7], [3, 14, 7, 7], [13, 14, 12, 7]],
  "adaptive-grid": [[3, 3, 13, 7], [20, 3, 13, 7], [3, 14, 13, 7], [20, 14, 13, 7]],
  grid: [0, 1, 2].flatMap(row => [0, 1, 2].map(column => [3 + column * 11, 2 + row * 7, 8, 5])),
};

function StructurePicture({ id }: { id: keyof typeof pictures }) {
  return <svg className="container-picker-picture" viewBox="0 0 36 24" width="36" height="24" aria-hidden="true">
    <rect x=".5" y=".5" width="35" height="23" className="container-picker-page" />
    {pictures[id].map(([x, y, width, height]) => <rect key={`${x}-${y}`} {...{ x, y, width, height }} />)}
  </svg>;
}

export function ContainerPicker({ doc, target, columnsOnly, onInsert }: {
  doc: Doc; target: ContainerPlacement | null; columnsOnly: boolean; onInsert: (result: NonNullable<ReturnType<typeof insertContainer>>, choice: string) => void;
}) {
  const { text, caption, locale } = useText();
  const adaptive = adaptiveGridText(locale);
  const [grid, setGrid] = useState(false);
  const gridButton = useRef<HTMLButtonElement>(null);
  const restoreGrid = useRef(false);
  useLayoutEffect(() => {
    if (!grid && restoreGrid.current) {
      restoreGrid.current = false;
      gridButton.current?.focus({ preventScroll: true });
    }
  }, [grid]);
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
  if (grid) return <GridSizePicker onConfirm={(size) => onChoose("grid", size)} onBack={() => { restoreGrid.current = true; setGrid(false); }} />;
  return <div className="container-picker">
    <p className="container-picker-target">{text(target.relation === "inside" ? "containers.inside" :
      target.relation === "after" ? "containers.after" : "containers.end", { name: name ?? "" })}</p>
    {!columnsOnly && <section>
      <h3>{text("containers.structure")}</h3>
      <div className="container-picker-layouts">
        {([
          ["section", text("containers.section"), text("containers.sectionHint")],
          ["group", text("containers.addGroup"), text("containers.groupHint")],
          ["group-row", text("containers.addHorizontalGroup"), text("containers.horizontalGroupHint")],
          ["group-constrained", text("containers.addConstrainedGroup"), text("containers.constrainedGroupHint")],
          ["group-wrap", text("containers.addWrap"), text("containers.wrapHint")],
          ["adaptive-grid", adaptive.title, adaptive.hint],
          ["grid", text("containers.addGrid"), text("containers.gridHint")],
        ] as const).map(([id, label, hint]) => (
          <button key={id} type="button" className="container-picker-group" data-container-choice={id}
            ref={id === "grid" ? gridButton : undefined} aria-description={hint} title={hint} onClick={() => id === "grid" ? setGrid(true) : onChoose(id)}>
            <StructurePicture id={id} />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </section>}
    <section>
      <h3>{text("containers.columns")}</h3>
      <div className="container-picker-layouts">
        {columnLayouts.map(({ id, label, widths }) => (
          <button type="button" key={id} data-container-choice={id}
            aria-label={text("containers.addLayout", { layout: caption(label) })}
            aria-description={text("containers.columnsHint")} onClick={() => onChoose(id)}>
            <span className="container-picker-diagram" aria-hidden="true">
              {widths.map((width, i) => <span key={i} style={{ flexGrow: width ? parseFloat(width) : 1 }} />)}
            </span>
            {caption(label)}
          </button>
        ))}
      </div>
      <ColumnRatioField adding onApply={onChoose} />
    </section>
  </div>;
}

export default ContainerPicker;
