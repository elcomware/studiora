import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import type { DNode, Doc } from "./doc";
import { describeStructureNode } from "./structureDescription";
import { Icon } from "./icons";
import { normalizeOutlineSearch, OutlineSearch } from "./Outline";
import NodeOutline, { matchingOutlinePaths } from "./NodeOutline";
import "./structure-tool.css";

type StructureToolProps = {
  doc: Doc;
  selected: string;
  onSelect: (path: string) => void;
  onAdd: (scope: string, type: string) => void;
};

type Labels = Pick<ReturnType<typeof useText>, "text" | "caption" | "number">;

export function StructureTool({ doc, selected, onSelect, onAdd }: StructureToolProps) {
  const labels = useText();
  const templatesID = useId();
  const partsID = useId();
  const [filter, setFilter] = useState("");
  const query = normalizeOutlineSearch(filter);
  const sections = ([
    { kind: "template", label: "studio.templates", id: templatesID, items: doc.templates },
    { kind: "part", label: "studio.parts", id: partsID, items: doc.parts },
  ] as const).map(({ items, kind, ...section }) => ({
    ...section, kind,
    matches: (items ?? []).flatMap((item) => {
      const scopeMatches = !query || normalizeOutlineSearch(item.name).includes(query);
      const match = scopeMatches || matchingOutlinePaths(item.nodes, `${kind}:${item.id}`, query,
        labels.caption, (node) => describeStructureNode(node, labels)).size > 0;
      return match ? [{ item, nodeFilter: scopeMatches ? "" : query }] : [];
    }),
  }));
  return (
    <div className="structure-tool">
      <p className="structure-tool-intro">{labels.text("studio.structureHint")}</p>
      <OutlineSearch label={labels.text("studio.structureFind")} value={filter} onChange={setFilter} />
      {query && sections.every(({ matches }) => !matches.length) &&
        <p className="structure-tool-empty" role="status">{labels.text("studio.structureNoMatches")}</p>}
      {sections.filter(({ matches }) => !query || matches.length > 0).map(({ kind, label, id, matches }) => (
        <section key={kind} aria-labelledby={id}>
          <h3 id={id}>{labels.text(label)}</h3>
          {matches.length ? (
            <ul className="structure-tool-scopes">
              {matches.map(({ item, nodeFilter }, index) => (
                <StructureScope key={item.id} {...{
                  kind, item, selected, onSelect, onAdd, labels, nodeFilter, searching: !!query,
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

function StructureScope({ kind, item, selected, onSelect, onAdd, labels, initiallyOpen, nodeFilter, searching }: {
  kind: "template" | "part";
  item: { id: string; name: string; nodes: DNode[] | null };
  selected: string;
  onSelect: StructureToolProps["onSelect"];
  onAdd: StructureToolProps["onAdd"];
  labels: Labels;
  initiallyOpen: boolean;
  nodeFilter: string;
  searching: boolean;
}) {
  const labelID = useId();
  const bodyID = useId();
  const scope = `${kind}:${item.id}`;
  const active = selected === scope || selected.startsWith(`${scope}/`);
  const [choice, setChoice] = useState<{ selection: string; open: boolean }>();
  const selectedInStructure = selected.startsWith("template:") || selected.startsWith("part:");
  const open = searching || (choice?.selection === selected ? choice.open : active || (choice?.open ?? (initiallyOpen && !selectedInStructure)));
  const outlineDetails = {
    renderNodeDetails: (node: DNode) => describeStructureNode(node, labels) || null,
  };
  return (
    <li className="structure-tool-scope">
      <button className="structure-tool-scope-toggle" type="button" id={labelID}
        aria-expanded={open} aria-controls={bodyID} title={item.name} disabled={searching}
        onClick={() => setChoice({ selection: selected, open: !open })}>
        <Icon name="forward" size={12} />
        <Icon name={kind} size={16} />
        <span className="structure-tool-scope-name">{item.name}</span>
      </button>
      <div id={bodyID} className="structure-tool-scope-body" role="group" aria-labelledby={labelID} hidden={!open}>
        {open && <>
          {item.nodes?.length ?
            <NodeOutline filter={nodeFilter} nodes={item.nodes} scope={scope} selected={selected} onSelect={onSelect} {...outlineDetails} /> :
            <p className="structure-tool-empty">{labels.text("studio.structureNoElements")}</p>}
          <button type="button" className="structure-tool-add" onClick={() => onAdd(scope, "group")}>
            {labels.text("studio.addGroup")}
          </button>
        </>}
      </div>
    </li>
  );
}

export default StructureTool;
