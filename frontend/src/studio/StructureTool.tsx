import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { columnLayouts, layoutOf, type DNode, type Doc } from "./doc";
import { Icon } from "./icons";
import { NodeOutline } from "./Outline";
import "./structure-tool.css";

type StructureToolProps = {
  doc: Doc;
  selected: string;
  onSelect: (path: string) => void;
  onAdd: (scope: string, type: string) => void;
};

type Labels = Pick<ReturnType<typeof useText>, "text" | "caption" | "number">;

function elementCount(count: number, { text, number }: Labels) {
  return count === 1 ? text("studio.structureElementOne") :
    text("studio.structureElementCount", { count: number.format(count) });
}

export function describeStructureNode(node: DNode, labels: Labels): string {
  const { text, caption, number } = labels;
  if (node.type === "group") return elementCount(node.children?.length ?? 0, labels);
  if (node.type === "column") {
    const width = node.props?.width;
    if (width) return text("studio.structureWidth", { width });
    return text("studio.structureFlexible");
  }
  if (node.type !== "columns") return "";

  const count = node.children?.length ?? 0;
  const layout = columnLayouts.find((entry) => entry.id === layoutOf(node));
  // Equal presets already include the count in their localized name.
  if (layout && !layout.id.includes("-")) return caption(layout.label);
  const cells = count === 1 ? text("studio.structureCellOne") :
    text("studio.structureCellCount", { count: number.format(count) });
  return `${layout ? caption(layout.label) : text("studio.structureCustomLayout")} · ${cells}`;
}

export function StructureTool({ doc, selected, onSelect, onAdd }: StructureToolProps) {
  const labels = useText();
  const templatesID = useId();
  const partsID = useId();
  return (
    <div className="structure-tool">
      <p className="structure-tool-intro">{labels.text("studio.structureHint")}</p>
      {([
        { kind: "template", label: "studio.templates", id: templatesID, items: doc.templates },
        { kind: "part", label: "studio.parts", id: partsID, items: doc.parts },
      ] as const).map(({ kind, label, id, items }) => (
        <section key={kind} aria-labelledby={id}>
          <h3 id={id}>{labels.text(label)}</h3>
          {items?.length ? (
            <ul className="structure-tool-scopes">
              {items.map((item, index) => (
                <StructureScope key={item.id} {...{
                  kind, item, selected, onSelect, onAdd, labels,
                  initiallyOpen: kind === "template" && index === 0,
                }} />
              ))}
            </ul>
          ) : <p className="structure-tool-empty">{labels.text("studio.structureEmpty")}</p>}
        </section>
      ))}
    </div>
  );
}

function StructureScope({ kind, item, selected, onSelect, onAdd, labels, initiallyOpen }: {
  kind: "template" | "part";
  item: { id: string; name: string; nodes: DNode[] | null };
  selected: string;
  onSelect: StructureToolProps["onSelect"];
  onAdd: StructureToolProps["onAdd"];
  labels: Labels;
  initiallyOpen: boolean;
}) {
  const labelID = useId();
  const bodyID = useId();
  const scope = `${kind}:${item.id}`;
  const active = selected === scope || selected.startsWith(`${scope}/`);
  const [choice, setChoice] = useState<{ selection: string; open: boolean }>();
  const selectedInStructure = selected.startsWith("template:") || selected.startsWith("part:");
  const open = choice?.selection === selected ? choice.open : active || (initiallyOpen && !selectedInStructure);
  const outlineDetails = {
    renderNodeDetails: (node: DNode) => describeStructureNode(node, labels) || null,
  };
  return (
    <li className="structure-tool-scope">
      <button className="structure-tool-scope-toggle" type="button" id={labelID}
        aria-expanded={open} aria-controls={bodyID} title={item.name}
        onClick={() => setChoice({ selection: selected, open: !open })}>
        <Icon name="forward" size={12} />
        <Icon name={kind} size={16} />
        <span className="structure-tool-scope-name">{item.name}</span>
      </button>
      <div id={bodyID} className="structure-tool-scope-body" role="group" aria-labelledby={labelID} hidden={!open}>
        {open && <>
          {item.nodes?.length ?
            <NodeOutline nodes={item.nodes} scope={scope} selected={selected} onSelect={onSelect} {...outlineDetails} /> :
            <p className="structure-tool-empty">{labels.text("studio.structureNoElements")}</p>}
          <button type="button" className="structure-tool-add" onClick={() => onAdd(scope, "group")}>
            {labels.text("studio.addGroup")}
          </button>
        </>}
      </div>
    </li>
  );
}
