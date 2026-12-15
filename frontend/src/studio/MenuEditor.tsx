import { useMemo, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { askConfirm, askText } from "../dialogs";
import { anchorsOf, type Doc, type MenuItem } from "./doc";
import { ready } from "./ready";
import { Icon } from "./icons";
import {
  addItem,
  addMenu,
  canIndent,
  editMenu,
  indentItem,
  MAX_DEPTH,
  menuUses,
  moveItem,
  outdentItem,
  removeItem,
  removeMenu,
  updateItem,
} from "./menus";

// MenuEditor (Menu › Menu items): add, rename, link, reorder and nest the
// links of a menu. Menu elements on the canvas show the menu they name.

const URL_CHOICE = "__url";
// Page IDs and anchor slugs cannot contain a hash.
const sectionChoice = (page: string, anchor: string) => `${page}#${anchor}`;

export function MenuEditor(props: { doc: Doc; onChange: (d: Doc) => void; initialMenuId?: string }) {
  const { doc, onChange } = props;
  const { text, number } = useText();
  const menus = doc.menus ?? [];
  // Start with the menu selected on the canvas or used by its header.
  const [menuId, setMenuId] = useState(() => menus.find((m) => m.id === props.initialMenuId)?.id ??
    menus.find((m) => menuUses(doc, m.id) > 0)?.id ?? menus[0]?.id ?? "");
  const menu = menus.find((m) => m.id === menuId) ?? menus[0];
  const anchors = useMemo(() => new Map((ready.s6b ? anchorsOf(doc.pages) : [])
    .map((a) => [sectionChoice(a.pageId, a.anchor), a])), [doc.pages]);

  const newMenu = async () => {
    const name = await askText(text("menu.name"), "Footer links", text("menu.add"));
    if (!name) return;
    const r = addMenu(doc, name);
    onChange(r.doc);
    setMenuId(r.id);
  };

  if (!menu)
    return (
      <>
        <p className="muted">{text("menu.none")}</p>
        <button onClick={newMenu}>{text("menu.new")}</button>
      </>
    );

  const uses = menuUses(doc, menu.id);
  const home = doc.pages?.find((p) => p.home) ?? doc.pages?.[0];
  const linked = new Set<string>();
  const collect = (items: MenuItem[] | null | undefined) =>
    (items ?? []).forEach((i) => {
      if (i.page && !i.anchor) linked.add(i.page);
      collect(i.items);
    });
  collect(menu.items);
  const unlinked = (doc.pages ?? []).filter((p) => p.status === "publish" && !linked.has(p.id));

  return (
    <div className="menu-editor">
      <div className="field compact">
        <label htmlFor="menu-pick">{text("menu.label")}</label>
        <div className="token-row">
          <select id="menu-pick" value={menu.id} onChange={(e) => setMenuId(e.target.value)}>
            {menus.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <button onClick={newMenu}>{text("menu.newShort")}</button>
        </div>
      </div>
      <div className="field compact">
        <label htmlFor="menu-name">{text("file.name")}</label>
        <input id="menu-name" value={menu.name} onChange={(e) => onChange(editMenuName(doc, menu.id, e.target.value))} />
      </div>
      <p className="muted small">
        {uses ? text(uses === 1 ? "menu.oneUse" : "menu.manyUses", { count: number.format(uses) }) : text("menu.notUsed")}{" "}
        {text("menu.levels", { count: number.format(MAX_DEPTH) })}
      </p>

      <ol className="menu-items" aria-label={text("menu.items")}>
        <Items anchors={anchors} doc={doc} menuId={menu.id} items={menu.items ?? []} at={[]} onChange={onChange} />
      </ol>

      <div className="tool-row">
        <button
          onClick={() => home && onChange(addItem(doc, menu.id, [], { label: "New link", page: home.id }))}
          disabled={!home}
        >
          {text("menu.addLink")}
        </button>
        {unlinked.length > 0 && (
          <button
            onClick={() => {
              let next = doc;
              for (const p of unlinked) next = addItem(next, menu.id, [], { label: p.title, page: p.id });
              onChange(next);
            }}
            title={unlinked.map((p) => p.title).join(", ")}
          >
            {text("menu.addMissing", { count: number.format(unlinked.length) })}
          </button>
        )}
      </div>
      <button
        className="danger"
        disabled={uses > 0}
        title={uses ? text("menu.removeReferences") : undefined}
        onClick={async () => {
          if (!(await askConfirm(text("menu.deleteAsk", { name: menu.name }), { ok: text("menu.delete"), danger: true }))) return;
          onChange(removeMenu(doc, menu.id));
          setMenuId("");
        }}
      >
        {text("menu.delete")}
      </button>
    </div>
  );
}

const editMenuName = (doc: Doc, id: string, name: string): Doc => {
  const next = editMenu(doc, id, () => undefined);
  const m = next.menus?.find((x) => x.id === id);
  if (m) m.name = name;
  return next;
};

function Items(props: {
  doc: Doc; menuId: string; items: MenuItem[]; at: number[]; onChange: (d: Doc) => void;
  anchors: ReadonlyMap<string, ReturnType<typeof anchorsOf>[number]>;
}) {
  const { anchors, doc, menuId, onChange } = props;
  const { text } = useText();
  const menu = doc.menus!.find((m) => m.id === menuId)!;
  return (
    <>
      {props.items.map((it, i) => {
        const path = [...props.at, i];
        const key = path.join("-");
        const name = it.label || text("menu.untitled");
        const savedSection = it.page && it.anchor ? sectionChoice(it.page, it.anchor) : "";
        // Keep a saved target visible if its section was removed. Do not
        // silently retarget it; the user can choose a replacement here.
        const missing = savedSection && !anchors.has(savedSection);
        return (
          <li key={key} className="menu-item">
            <div className="token-row">
              <input
                aria-label={text("menu.itemLabel", { name })}
                value={it.label}
                onChange={(e) => onChange(updateItem(doc, menuId, path, { label: e.target.value }))}
              />
              <button
                className="icon-button danger"
                aria-label={text("menu.removeLink", { name })}
                title={text("menu.removeLink", { name })}
                onClick={() => onChange(removeItem(doc, menuId, path))}
              >
                ×
              </button>
            </div>
            <select
              aria-label={text("menu.itemLink", { name })}
              value={savedSection || it.page || URL_CHOICE}
              onChange={(e) => {
                const value = e.target.value;
                const [page, anchor] = value.split("#");
                onChange(updateItem(doc, menuId, path, value === URL_CHOICE ? { url: it.url || "#" } : { page, anchor }));
              }}
            >
              {doc.pages?.map((p) => (
                <option key={p.id} value={p.id}>
                  {text("menu.pageOption", { page: p.title })}
                </option>
              ))}
              {Array.from(anchors, ([key, a]) => (
                <option key={key} value={key}>
                  {text("menu.sectionOption", { anchor: a.anchor, page: a.page })}
                </option>
              ))}
              {missing && <option value={savedSection} disabled>
                {text("menu.sectionMissing", { anchor: it.anchor ?? "", page: doc.pages?.find((p) => p.id === it.page)?.title ?? it.page ?? "" })}
              </option>}
              <option value={URL_CHOICE}>{text("menu.web")}</option>
            </select>
            {!it.page && (
              <input
                aria-label={text("menu.address", { name })}
                placeholder={text("menu.addressPlaceholder")}
                value={it.url ?? ""}
                onChange={(e) => onChange(updateItem(doc, menuId, path, { url: e.target.value }))}
              />
            )}
            <div className="menu-item-tools">
              <button
                className="icon-button"
                aria-label={text("menu.moveUp", { name })}
                title={text("menu.moveUpTitle")}
                disabled={i === 0}
                onClick={() => onChange(moveItem(doc, menuId, path, -1))}
              >
                <Icon name="up" size={16} />
              </button>
              <button
                className="icon-button"
                aria-label={text("menu.moveDown", { name })}
                title={text("menu.moveDownTitle")}
                disabled={i === props.items.length - 1}
                onClick={() => onChange(moveItem(doc, menuId, path, 1))}
              >
                <Icon name="down" size={16} />
              </button>
              <button
                className="icon-button"
                aria-label={text("menu.nestNamed", { name })}
                title={text("menu.nestTitle")}
                disabled={!canIndent(menu, path)}
                onClick={() => onChange(indentItem(doc, menuId, path))}
              >
                <Icon name="submenu" size={16} /> {text("menu.nest")}
              </button>
              <button
                className="icon-button"
                aria-label={text("menu.unnestNamed", { name })}
                title={text("menu.unnestTitle")}
                disabled={path.length < 2}
                onClick={() => onChange(outdentItem(doc, menuId, path))}
              >
                <Icon name="back" size={16} /> {text("menu.unnest")}
              </button>
              <button
                className="icon-button"
                aria-label={text("menu.addSubLink", { name })}
                title={text("menu.addSubLinkTitle")}
                disabled={path.length >= MAX_DEPTH}
                onClick={() =>
                  onChange(addItem(doc, menuId, path, { label: "New link", page: it.page || doc.pages?.[0]?.id || "" }))
                }
              >
                <Icon name="new" size={16} />
              </button>
            </div>
            {it.items && it.items.length > 0 && (
              <ol className="menu-items nested" aria-label={text("menu.subLinks", { name })}>
                <Items anchors={anchors} doc={doc} menuId={menuId} items={it.items} at={path} onChange={onChange} />
              </ol>
            )}
          </li>
        );
      })}
    </>
  );
}
