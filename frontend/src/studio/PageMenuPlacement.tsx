import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { updatePage, type Doc, type Menu, type Page } from "./doc";
import { menuUses } from "./menus";
import { appendPageToMenu, menuParents, pageMenuPlacements, pageMenuSections } from "./pageMenuModel";

type PlacementProps = { doc: Doc; page: Page; onChange: (d: Doc) => void };

export function PageMenuPlacement({ doc, page, onChange }: PlacementProps) {
  const { text, locale } = useText();
  const fr = locale === "fr";
  const menuField = useId();
  const ownerField = useId();
  const [menuId, setMenuId] = useState("");
  const menus = doc.menus ?? [];
  const selected = menus.find((menu) => menu.id === menuId) ?? menus[0];
  const placements = pageMenuPlacements(doc, page.id);
  // A page inside several sections can say which one menus mark.
  const sections = pageMenuSections(doc, page.id);
  const listed = placements.length > 0;
  const owners = doc.pages?.filter((other) => other.id !== page.id && (other.id === page.belongsTo ||
    (listed ? sections.includes(other.id) : pageMenuPlacements(doc, other.id).length > 0))) ?? [];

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
    {(page.belongsTo || (listed ? sections.length > 1 : !page.home)) && <div className="field compact">
      <label htmlFor={ownerField}>{fr ? "Appartient à" : "Belongs to"}</label>
      <select id={ownerField} aria-describedby={`${ownerField}-hint`} value={page.belongsTo ?? ""}
        onChange={(event) => onChange(updatePage(doc, page.id, { belongsTo: event.target.value }))}>
        <option value="">{listed ? fr ? "Automatique" : "Automatic" : fr ? "Aucune autre page" : "No other page"}</option>
        {owners.map((other) => <option key={other.id} value={other.id}>{other.title}</option>)}
      </select>
      <small id={`${ownerField}-hint`} className="muted">{listed
        ? fr ? "Cette page figure dans plusieurs sections. Les menus signalent celle-ci comme active."
          : "This page is in several sections. Menus mark this one as active."
        : fr ? "Ici, les menus signalent l’élément de cette page comme actif."
          : "On this page, menus mark that page’s item as active."}</small>
    </div>}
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
