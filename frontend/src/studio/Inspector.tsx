import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { ImageField, VideoField } from "./assets";
import { ready } from "./ready";
import { RichText, richTypes } from "./richtext";
import { StyleEditor } from "./StyleEditor";
import {
  columnLayouts,
  getNode,
  insert,
  insertable,
  layoutOf,
  move,
  parsePath,
  remove,
  scopeLabel,
  setProp,
  setRowLayout,
  spec,
  type Doc,
  type Field,
} from "./doc";

// The inspector edits whatever is selected. Its controls come from the
// vocabulary specs, so a new node type needs no new inspector code.

export function NodeInspector(props: {
  doc: Doc;
  path: string;
  issues: { path: string; message: string }[];
  onChange: (doc: Doc, select?: string) => void;
}) {
  const { doc, path } = props;
  const { text, caption } = useText();
  const node = getNode(doc, path);
  const p = parsePath(path);
  const id = useId();
  const [tab, setTab] = useState<"content" | "appearance">("content");
  const [adding, setAdding] = useState<"" | "inside" | "after">("");
  if (!node || !p) return <p className="muted">{text("inspector.missing")}</p>;
  const s = spec(node.type);
  const parentPath = p.indexes.length > 1 ? `${p.scope}:${p.id}/${p.indexes.slice(0, -1).join("/")}` : `${p.scope}:${p.id}`;
  const parent = p.indexes.length > 1 ? getNode(doc, parentPath) : undefined;
  const index = p.indexes[p.indexes.length - 1];
  const owners = p.scope === "page" ? doc.pages : p.scope === "part" ? doc.parts : doc.templates;
  const siblings = parent ? parent.children : owners?.find((item) => item.id === p.id)?.nodes;

  const add = (type: string) => {
    const made = spec(type)!.make(doc);
    const r = adding === "inside" ? insert(doc, path, made) : insert(doc, parentPath, made, index + 1);
    setAdding("");
    if (r) props.onChange(r.doc, r.path);
  };

  const choices = adding === "inside" ? insertable(doc, p.scope, node.type) : insertable(doc, p.scope, parent?.type);

  return (
    <div className="inspector-body">
      <header className="editor-inspector-context">
        <div className="editor-inspector-path muted" aria-label={text("inspector.selectionPath")}>
          <span>{text("inspector.scope", {
            scope: text(p.scope === "page" ? "studio.page" : p.scope === "part" ? "inspector.part" : "studio.template"),
            name: scopeLabel(doc, p),
          })}</span>
          {p.indexes.slice(1).map((_, depth) => {
            const ancestorPath = `${p.scope}:${p.id}/${p.indexes.slice(0, depth + 1).join("/")}`;
            const ancestor = getNode(doc, ancestorPath);
            return ancestor && <span key={ancestorPath}>{caption(spec(ancestor.type)?.label ?? ancestor.type)}</span>;
          })}
        </div>
        <h3>{caption(s?.label ?? node.type)}</h3>
      </header>
      {props.issues.map((i) => (
        <p key={i.path + i.message} className="banner error small" role="alert">
          {i.message}
        </p>
      ))}
      {ready.boxStyles && (
        <div className="inspector-tabs" role="tablist" aria-label={text("inspector.propertyTabs")}>
          {(["content", "appearance"] as const).map((item) => (
            <button
              key={item}
              id={`${id}-${item}-tab`}
              type="button"
              role="tab"
              data-inspector-tab={item}
              aria-selected={tab === item}
              aria-controls={`${id}-${item}`}
              tabIndex={tab === item ? 0 : -1}
              onClick={() => setTab(item)}
              onKeyDown={(e) => {
                if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
                e.preventDefault();
                const next = e.key === "Home" ? "content" : e.key === "End" ? "appearance" :
                  item === "content" ? "appearance" : "content";
                setTab(next);
                document.getElementById(`${id}-${next}-tab`)?.focus();
              }}
            >
              {text(item === "content" ? "inspector.contentTab" : "inspector.appearanceTab")}
            </button>
          ))}
        </div>
      )}
      <div
        className="inspector-pane"
        id={ready.boxStyles ? `${id}-content` : undefined}
        role={ready.boxStyles ? "tabpanel" : undefined}
        aria-labelledby={ready.boxStyles ? `${id}-content-tab` : undefined}
        hidden={ready.boxStyles && tab !== "content"}
      >
        {s?.fields.map((f) =>
          f.key === "text" && richTypes.has(node.type) ? (
            <RichText
              key={`${path}:text`}
              id="f-text"
              label={caption(f.label)}
              text={node.props?.text ?? ""}
              rich={node.props?.rich ?? ""}
              colours={doc.tokens.colors ?? []}
              onChange={(text, rich) => props.onChange(setProp(setProp(doc, path, "text", text), path, "rich", rich))}
            />
          ) : (
            <FieldControl
              key={f.key}
              field={f}
              doc={doc}
              value={node.props?.[f.key] ?? ""}
              onChange={(v) => {
                // Plain edits replace formatted text (rich), which must hold the same words.
                const next = setProp(doc, path, f.key, v);
                props.onChange(f.key === "text" && node.props?.rich ? setProp(next, path, "rich", "") : next);
              }}
            />
          ),
        )}
        {node.type === "columns" && (
          <div className="field">
            <span id="row-layout-label">{text("inspector.cells")}</span>
            <div id="row-layout" className="layout-picker" role="radiogroup" aria-labelledby="row-layout-label" tabIndex={-1}>
              {columnLayouts.map((l) => (
                <button
                  key={l.id}
                  role="radio"
                  aria-checked={layoutOf(node) === l.id}
                  aria-label={caption(l.label)}
                  title={caption(l.label)}
                  data-layout={l.id}
                  onClick={() => props.onChange(setRowLayout(doc, path, l.id))}
                >
                  {l.widths.map((w, i) => (
                    <span key={i} style={w ? { flex: `0 0 ${w}` } : undefined} />
                  ))}
                </button>
              ))}
            </div>
            <p className="muted small">{text("inspector.cellsHelp")}</p>
          </div>
        )}
        {ready.s6b && (
          <>
            <FieldControl
              field={{ key: "anchor", label: text("inspector.anchor"), kind: "text" }}
              doc={doc}
              value={node.props?.anchor ?? ""}
              onChange={(v) => props.onChange(setProp(doc, path, "anchor", v.trim()))}
            />
            {node.props?.anchor && (
              <p className="muted small">{text("inspector.anchorHelp", { anchor: `#${node.props.anchor}` })}</p>
            )}
          </>
        )}
        {s?.fields.length === 0 && !ready.boxStyles && <p className="muted">{text("inspector.noSettings")}</p>}
      </div>
      {ready.boxStyles && (
        <div className="inspector-pane" id={`${id}-appearance`} role="tabpanel" aria-labelledby={`${id}-appearance-tab`} hidden={tab !== "appearance"}>
          <StyleEditor key={path} doc={doc} path={path} onChange={(d) => props.onChange(d)} />
        </div>
      )}

      <div className="tool-row inspector-actions">
        <button
          onClick={() => props.onChange(...flip(move(doc, path, -1)))}
          disabled={index === 0}
          aria-label={text("menu.moveUpTitle")}
        >
          ↑
        </button>
        <button
          onClick={() => props.onChange(...flip(move(doc, path, 1)))}
          aria-label={text("menu.moveDownTitle")}
          disabled={index + 1 >= (siblings?.length ?? 0)}
        >
          ↓
        </button>
        {s?.container && (
          <button onClick={() => setAdding(adding === "inside" ? "" : "inside")}>{text("inspector.addInside")}</button>
        )}
        <button onClick={() => setAdding(adding === "after" ? "" : "after")}>{text("inspector.addAfter")}</button>
        <button className="danger" onClick={() => props.onChange(remove(doc, path), "")}>
          {text("history.delete")}
        </button>
      </div>
      {adding && (
        <div className="palette" role="menu">
          {choices.map((c) => (
            <button key={c.type} role="menuitem" onClick={() => add(c.type)}>
              {caption(c.label)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const flip = (r: { doc: Doc; path: string }): [Doc, string] => [r.doc, r.path];

function FieldControl(props: { field: Field; doc: Doc; value: string; onChange: (v: string) => void }) {
  const { field: f, doc, value } = props;
  const { text, caption } = useText();
  const id = `f-${f.key}`;
  let control;
  switch (f.kind) {
    case "longtext":
      control = <textarea id={id} rows={4} value={value} onChange={(e) => props.onChange(e.target.value)} />;
      break;
    case "select":
      control = (
        <select id={id} value={value} onChange={(e) => props.onChange(e.target.value)}>
          {f.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {caption(o.label)}
            </option>
          ))}
        </select>
      );
      break;
    case "color":
      control = (
        <select id={id} value={value} onChange={(e) => props.onChange(e.target.value)}>
          <option value="">{text("inspector.none")}</option>
          {doc.tokens.colors?.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      );
      break;
    case "page":
      control = (
        <select id={id} value={value} onChange={(e) => props.onChange(e.target.value)}>
          <option value="">{text("inspector.none")}</option>
          {doc.pages?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      );
      break;
    case "menu":
      control = (
        <select id={id} value={value} onChange={(e) => props.onChange(e.target.value)}>
          {doc.menus?.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      );
      break;
    case "part":
      control = (
        <select id={id} value={value} onChange={(e) => props.onChange(e.target.value)}>
          {doc.parts?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      );
      break;
    case "image":
      control = <ImageField id={id} value={value} onChange={props.onChange} />;
      break;
    case "video":
      control = <VideoField id={id} value={value} onChange={props.onChange} />;
      break;
    default:
      control = (
        <input
          id={id}
          value={value}
          placeholder={f.kind === "length" ? text("inspector.length") : f.kind === "url" ? "https://…" : ""}
          onChange={(e) => props.onChange(e.target.value)}
        />
      );
  }
  return (
    <div className="field compact">
      <label htmlFor={id}>
        {caption(f.label)}
        {f.required && <span aria-hidden> *</span>}
      </label>
      {control}
    </div>
  );
}
