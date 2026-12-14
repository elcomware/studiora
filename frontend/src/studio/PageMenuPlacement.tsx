import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import type { Doc, Menu, Page } from "./doc";
import { menuUses } from "./menus";
import { appendPageToMenu, menuParents, pageMenuPlacements } from "./pageMenuPlacement";

type PlacementProps = { doc: Doc; page: Page; onChange: (d: Doc) => void };

export function PageMenuPlacement({ doc, page, onChange }: PlacementProps) {
  const { text } = useText();
  const menuField = useId();
  const [menuId, setMenuId] = useState("");
  const menus = doc.menus ?? [];
  const selected = menus.find((menu) => menu.id === menuId) ?? menus[0];
  const placements = pageMenuPlacements(doc, page.id);

  return <>
    {placements.length > 0 && (
      <div className="field compact">
        <strong>{text("studio.pageMenuPlacements")}</strong>
        <ul className="small">
          {placements.map(({ menuId: id, menuName, path, labels }) => (
            <li key={`${id}:${path.join(".")}`}><bdi>{menuName}</bdi>: <bdi>{labels.join(" › ")}</bdi></li>
          ))}
        </ul>
      </div>
    )}
    {!selected && <p className="muted small">{text("studio.pageMenuUnavailable")}</p>}
    {selected && page.status !== "publish" && <p className="muted small">{text("studio.pageMenuPublish")}</p>}
    {selected && page.status === "publish" && (
      <>
        <div className="field compact">
          <label htmlFor={menuField}>{text("studio.pageMenuSelect")}</label>
          <select id={menuField} value={selected.id} onChange={(event) => setMenuId(event.target.value)}>
            {menus.map((menu) => <option key={menu.id} value={menu.id}>{menu.name}</option>)}
          </select>
        </div>
        {!menuUses(doc, selected.id) && <p className="muted small">{text("studio.pageMenuUnplaced")}</p>}
        {placements.some(({ menuId: id }) => id === selected.id) ?
          <p className="muted small">{text("studio.pageMenuAlready")}</p> :
          <MenuDestination key={selected.id} {...{ doc, page, onChange, menu: selected }} />}
      </>
    )}
  </>;
}

function MenuDestination({ doc, page, onChange, menu }: PlacementProps & { menu: Menu }) {
  const { text } = useText();
  const field = useId();
  const [parentId, setParentId] = useState("");
  const parents = menuParents(doc, menu);
  const parent = parents.find(({ path }) => path.join(".") === parentId);
  return (
    <div className="field compact">
      <label htmlFor={field}>{text("studio.pageMenuParent")}</label>
      <select id={field} value={parent?.path.join(".") ?? ""} onChange={(event) => setParentId(event.target.value)}>
        <option value="">{text("studio.pageMenuTop")}</option>
        {parents.map(({ path, labels }) => <option key={path.join(".")} value={path.join(".")}>{labels.join(" › ")}</option>)}
      </select>
      <div className="tool-row">
        <button type="button" disabled={!page.title.trim()} onClick={() => {
          const next = appendPageToMenu(doc, page.id, menu.id, parent?.path ?? []);
          if (next !== doc) onChange(next);
        }}>{text("studio.pageMenuAdd")}</button>
      </div>
    </div>
  );
}
