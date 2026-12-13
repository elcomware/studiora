import { useState } from "react";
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

export function MenuEditor(props: { doc: Doc; onChange: (d: Doc) => void }) {
  const { doc, onChange } = props;
  const menus = doc.menus ?? [];
  // Start with a menu the site shows, else the first.
  const [menuId, setMenuId] = useState(() => menus.find((m) => menuUses(doc, m.id) > 0)?.id ?? menus[0]?.id ?? "");
  const menu = menus.find((m) => m.id === menuId) ?? menus[0];

  const newMenu = async () => {
    const name = await askText("Menu name", "Footer links", "Add menu");
    if (!name) return;
    const r = addMenu(doc, name);
    onChange(r.doc);
    setMenuId(r.id);
  };

  if (!menu)
    return (
      <>
        <p className="muted">This design has no menu yet.</p>
        <button onClick={newMenu}>+ New menu</button>
      </>
    );

  const uses = menuUses(doc, menu.id);
  const home = doc.pages?.find((p) => p.home) ?? doc.pages?.[0];
  const linked = new Set<string>();
  const collect = (items: MenuItem[] | null | undefined) =>
    (items ?? []).forEach((i) => {
      if (i.page) linked.add(i.page);
      collect(i.items);
    });
  collect(menu.items);
  const unlinked = (doc.pages ?? []).filter((p) => p.status === "publish" && !linked.has(p.id));

  return (
    <div className="menu-editor">
      <div className="field compact">
        <label htmlFor="menu-pick">Menu</label>
        <div className="token-row">
          <select id="menu-pick" value={menu.id} onChange={(e) => setMenuId(e.target.value)}>
            {menus.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <button onClick={newMenu}>+ New</button>
        </div>
      </div>
      <div className="field compact">
        <label htmlFor="menu-name">Name</label>
        <input id="menu-name" value={menu.name} onChange={(e) => onChange(editMenuName(doc, menu.id, e.target.value))} />
      </div>
      <p className="muted small">
        {uses
          ? `Shown by ${uses} menu element${uses > 1 ? "s" : ""}.`
          : "Not shown anywhere yet: add a Menu element and pick this menu."}{" "}
        Up to {MAX_DEPTH} levels; a nested link opens as a submenu.
      </p>

      <ol className="menu-items" aria-label="Menu items">
        <Items doc={doc} menuId={menu.id} items={menu.items ?? []} at={[]} onChange={onChange} />
      </ol>

      <div className="tool-row">
        <button
          onClick={() => home && onChange(addItem(doc, menu.id, [], { label: "New link", page: home.id }))}
          disabled={!home}
        >
          + Add link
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
            + Add missing pages ({unlinked.length})
          </button>
        )}
      </div>
      <button
        className="danger"
        disabled={uses > 0}
        title={uses ? "Remove the menu elements that show it first" : undefined}
        onClick={async () => {
          if (!(await askConfirm(`Delete the menu "${menu.name}"?`, { ok: "Delete menu", danger: true }))) return;
          onChange(removeMenu(doc, menu.id));
          setMenuId("");
        }}
      >
        Delete menu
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

function Items(props: { doc: Doc; menuId: string; items: MenuItem[]; at: number[]; onChange: (d: Doc) => void }) {
  const { doc, menuId, onChange } = props;
  const menu = doc.menus!.find((m) => m.id === menuId)!;
  // S6b: sections with an anchor are link choices too (one-page sites).
  const anchors = ready.s6b ? anchorsOf(doc) : [];
  return (
    <>
      {props.items.map((it, i) => {
        const path = [...props.at, i];
        const key = path.join("-");
        const name = it.label || "Untitled link";
        return (
          <li key={key} className="menu-item">
            <div className="token-row">
              <input
                aria-label={`Label of ${name}`}
                value={it.label}
                onChange={(e) => onChange(updateItem(doc, menuId, path, { label: e.target.value }))}
              />
              <button
                className="icon-button danger"
                aria-label={`Remove ${name}`}
                title={`Remove ${name}`}
                onClick={() => onChange(removeItem(doc, menuId, path))}
              >
                ×
              </button>
            </div>
            <select
              aria-label={`Link of ${name}`}
              value={it.page || (it.url && anchors.some((a) => `#${a.anchor}` === it.url) ? it.url : URL_CHOICE)}
              onChange={(e) =>
                onChange(
                  updateItem(
                    doc,
                    menuId,
                    path,
                    e.target.value === URL_CHOICE
                      ? { url: it.url || "#" }
                      : e.target.value.startsWith("#")
                        ? { url: e.target.value }
                        : { page: e.target.value },
                  ),
                )
              }
            >
              {doc.pages?.map((p) => (
                <option key={p.id} value={p.id}>
                  Page: {p.title}
                </option>
              ))}
              {anchors.map((a) => (
                <option key={a.anchor + a.page} value={`#${a.anchor}`}>
                  Section: #{a.anchor} ({a.page})
                </option>
              ))}
              <option value={URL_CHOICE}>Web address…</option>
            </select>
            {!it.page && (
              <input
                aria-label={`Address of ${name}`}
                placeholder="https://… or #section"
                value={it.url ?? ""}
                onChange={(e) => onChange(updateItem(doc, menuId, path, { url: e.target.value }))}
              />
            )}
            <div className="menu-item-tools">
              <button
                className="icon-button"
                aria-label={`Move ${name} up`}
                title="Move up"
                disabled={i === 0}
                onClick={() => onChange(moveItem(doc, menuId, path, -1))}
              >
                <Icon name="up" size={16} />
              </button>
              <button
                className="icon-button"
                aria-label={`Move ${name} down`}
                title="Move down"
                disabled={i === props.items.length - 1}
                onClick={() => onChange(moveItem(doc, menuId, path, 1))}
              >
                <Icon name="down" size={16} />
              </button>
              <button
                className="icon-button"
                aria-label={`Nest ${name}`}
                title="Nest under the link above (submenu)"
                disabled={!canIndent(menu, path)}
                onClick={() => onChange(indentItem(doc, menuId, path))}
              >
                <Icon name="submenu" size={16} /> Nest
              </button>
              <button
                className="icon-button"
                aria-label={`Unnest ${name}`}
                title="Move out of the submenu"
                disabled={path.length < 2}
                onClick={() => onChange(outdentItem(doc, menuId, path))}
              >
                <Icon name="back" size={16} /> Unnest
              </button>
              <button
                className="icon-button"
                aria-label={`Add a link under ${name}`}
                title="Add a link in this item's submenu"
                disabled={path.length >= MAX_DEPTH}
                onClick={() =>
                  onChange(addItem(doc, menuId, path, { label: "New link", page: it.page || doc.pages?.[0]?.id || "" }))
                }
              >
                <Icon name="new" size={16} />
              </button>
            </div>
            {it.items && it.items.length > 0 && (
              <ol className="menu-items nested" aria-label={`Submenu of ${name}`}>
                <Items doc={doc} menuId={menuId} items={it.items} at={path} onChange={onChange} />
              </ol>
            )}
          </li>
        );
      })}
    </>
  );
}
