import { addFloatingRail, findFloatingRail, floatingRailBlocker } from "./floatingRail";
import { useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { SettingHelp } from "./SettingHelp";
import { useMenuText, type MenuMessage } from "../i18n/menuMessages";
import { askConfirm, askText } from "../dialogs";
import { anchorsOf, type Doc, type Menu, type MenuItem, type MenuPanel } from "./doc";
import { ready } from "./ready";
import { Icon } from "./icons";
import { IconField } from "./IconField";
import { UploadButton, assetOf, assetRef, useAssetsContext } from "./assets";
import {
  addItem,
  addMenu,
  canIndent,
  canPlaceUnder,
  editMenu,
  indentItem,
  itemAt,
  MAX_DEPTH,
  menuUses,
  moveItem,
  outdentItem,
  placeUnder,
  removeItem,
  removeMenu,
  updateItem,
} from "./menus";
import "./menu-workspace.css";

// MenuEditor (Menu › Menu items): add, rename, link, reorder and nest the
// links of a menu. Menu elements on the canvas show the menu they name.

const URL_CHOICE = "__url";
// Page IDs and anchor slugs cannot contain a hash.
const sectionChoice = (page: string, anchor: string) => `${page}#${anchor}`;

export function MenuEditor(props: { doc: Doc; onChange: (d: Doc, select?: string) => void; initialMenuId?: string; partId?: string; onSelect?: (path: string) => void }) {
  const { doc, onChange } = props;
  const { text, menuText, number, locale } = useMenuText();
  const fr = locale === "fr";
  const railReasonId = useId();
  const menus = doc.menus ?? [];
  // Start with the menu selected on the canvas or used by its header.
  const [menuId, setMenuId] = useState(() => menus.find((m) => m.id === props.initialMenuId)?.id ??
    menus.find((m) => menuUses(doc, m.id) > 0)?.id ?? menus[0]?.id ?? "");
  const menu = menus.find((m) => m.id === menuId) ?? menus[0];
  const anchors = useMemo(() => new Map((ready.s6b ? anchorsOf(doc.pages) : [])
    .map((a) => [sectionChoice(a.pageId, a.anchor), a])), [doc.pages]);

  const newMenu = async () => {
    const name = await askText(menuText("menu.name"), "Footer links", menuText("menu.add"));
    if (!name) return;
    const r = addMenu(doc, name);
    onChange(r.doc);
    setMenuId(r.id);
  };

  if (!menu)
    return (
      <>
        <p className="muted">{menuText("menu.none")}</p>
        <button onClick={newMenu}>{menuText("menu.new")}</button>
      </>
    );

  const rail = props.partId ? findFloatingRail(doc, props.partId) : "";
  const blocked = props.partId ? floatingRailBlocker(doc, props.partId, menu.id) : "footer";
  const railReason = blocked === "footer"
    ? (fr ? "Cette mise en page n’a pas de pied de page partagé." : "This layout has no shared footer.")
    : !rail && blocked === "menu"
      ? (fr ? "Utilisez 1 à 6 liens vers des pages publiées ou des URL, sans sous-menu." : "Use 1–6 links to published pages or URLs, without submenus.")
      : "";
  const railButton = (
    <button type="button" disabled={!!railReason} aria-describedby={railReason ? railReasonId : undefined}
      onClick={() => {
        if (rail) props.onSelect?.(rail);
        else if (props.partId) {
          const placed = addFloatingRail(doc, props.partId, menu.id);
          if (placed) onChange(placed.doc, placed.path);
        }
      }}>
      {rail ? (fr ? "Sélectionner la barre flottante" : "Select floating links rail") :
        (fr ? "Ajouter une barre de liens flottante" : "Add floating links rail")}
    </button>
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
      <div className="menu-settings">
        <div className="field compact">
          <label htmlFor="menu-pick">{menuText("menu.label")}</label>
          <div className="token-row">
            <select id="menu-pick" value={menu.id} onChange={(e) => setMenuId(e.target.value)}>
              {menus.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <button onClick={newMenu}>{menuText("menu.newShort")}</button>
          </div>
        </div>
        <div className="field compact">
          <label htmlFor="menu-name">{text("file.name")}</label>
          <input id="menu-name" value={menu.name} onChange={(e) => onChange(editMenuName(doc, menu.id, e.target.value))} />
        </div>
      </div>
      <p className="muted small">
        {uses ? menuText(uses === 1 ? "menu.oneUse" : "menu.manyUses", { count: number.format(uses) }) : menuText("menu.notUsed")}{" "}
        {menuText("menu.levels", { count: number.format(MAX_DEPTH) })}
      </p>

      {props.partId && (railReason ? <div className="field compact">
        {railButton}
        <small className="muted" id={railReasonId}>{railReason}</small>
      </div> : <SettingHelp key={rail ? "select" : "add"} label={fr ? "À propos des barres de liens flottantes" : "About floating links rails"}
        help={rail ? (fr ? "Personnalisez la barre dans l’inspecteur." : "Style the rail in the Inspector.") :
          (fr ? "La barre s’affiche sur ordinateur sur les pages qui utilisent ce pied de page."
            : "The rail appears on desktop pages that use this footer.")}>
        {railButton}
      </SettingHelp>)}
      <MenuWorkspace key={menu.id} {...{ menu, anchors, doc, onChange, home, unlinked }} />
      <button
        className="danger"
        disabled={uses > 0}
        title={uses ? menuText("menu.removeReferences") : undefined}
        onClick={async () => {
          if (!(await askConfirm(menuText("menu.deleteAsk", { name: menu.name }), { ok: menuText("menu.delete"), danger: true }))) return;
          onChange(removeMenu(doc, menu.id));
          setMenuId("");
        }}
      >
        {menuText("menu.delete")}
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

const pathKey = (path: number[]) => path.join(".");
type Anchors = ReadonlyMap<string, ReturnType<typeof anchorsOf>[number]>;
type MenuBranch = {
  item: MenuItem;
  path: number[];
  key: string;
  label: string;
  trail: string[];
  children: MenuBranch[];
};

function hierarchy(items: MenuItem[], labelFor: (item: MenuItem) => string, path: number[] = [], trail: string[] = []): MenuBranch[] {
  return items.map((item, index) => {
    const target = [...path, index], label = labelFor(item), labels = [...trail, label];
    return { item, path: target, key: pathKey(target), label, trail: labels,
      children: hierarchy(item.items ?? [], labelFor, target, labels) };
  });
}

const flatten = (items: MenuBranch[]): MenuBranch[] => items.flatMap((item) => [item, ...flatten(item.children)]);
const ancestors = (path: number[]) => path.slice(1).map((_, i) => pathKey(path.slice(0, i + 1)));

function MenuWorkspace({ menu, anchors, doc, onChange, home, unlinked }: {
  menu: Menu; anchors: Anchors; doc: Doc; onChange: (draft: Doc) => void;
  home: NonNullable<Doc["pages"]>[number] | undefined; unlinked: NonNullable<Doc["pages"]>;
}) {
  const { text, menuText, number } = useMenuText();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const [selection, setSelection] = useState([0]);
  const treeRef = useRef<HTMLElement>(null);
  const title = useId();
  const choices = useMemo(() => hierarchy(menu.items ?? [], (item) => item.label || menuText("menu.untitled")), [menu.items, menuText]);
  const flat = useMemo(() => flatten(choices), [choices]);
  const selected = flat.find((branch) => branch.key === pathKey(selection)) ?? flat[0];
  const pageNames = useMemo(() => new Map(doc.pages?.map((page) => [page.id, page.title])), [doc.pages]);
  const search = (value: string) => value.toLocaleLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  const term = search(query.trim());
  const filterTree = (branches: MenuBranch[]): MenuBranch[] => branches.flatMap((branch) => {
    const children = filterTree(branch.children);
    const { item } = branch;
    const target = item.page ? pageNames.get(item.page) : item.url;
    return children.length || search(`${branch.label} ${target ?? ""} ${item.anchor ?? ""}`).includes(term) ?
      [{ ...branch, children }] : [];
  });
  const visible = term ? filterTree(choices) : choices;

  const activate = (path: number[]) => {
    setSelection(path);
    setOpen((prev) => new Set([...prev, ...ancestors(path)]));
  };
  const apply = (next: Doc, path: number[], focus: "item" | "label" | "search" = "item") => {
    if (next === doc) return;
    onChange(next);
    // Position keys can move when a branch is reordered. Keep the changed
    // branch visible without applying old expansion to an unrelated row.
    setOpen(new Set(ancestors(path)));
    setSelection(path);
    setQuery("");
    requestAnimationFrame(() => {
      const layout = treeRef.current?.parentElement;
      const node = focus === "label" ? layout?.querySelector<HTMLElement>("[data-menu-label]") :
        focus === "search" ? layout?.querySelector<HTMLElement>(".menu-find") :
          treeRef.current?.querySelector<HTMLElement>(`[data-menu-row="${pathKey(path)}"]`);
      node?.focus();
    });
  };
  const add = (parent: number[]) => {
    const owner = parent.length ? itemAt(menu, parent) : undefined;
    const page = owner?.page || home?.id;
    if (!page) return;
    const nextIndex = (parent.length ? owner?.items : menu.items)?.length ?? 0;
    apply(addItem(doc, menu.id, parent, { label: menuText("menu.newLink"), page }), [...parent, nextIndex], "label");
  };

  const navigateRows = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
    const rows = Array.from(treeRef.current?.querySelectorAll<HTMLButtonElement>("[data-menu-row]") ?? []);
    const current = rows.indexOf(event.currentTarget);
    const next = event.key === "Home" ? 0 : event.key === "End" ? rows.length - 1 :
      current + (event.key === "ArrowUp" ? -1 : 1);
    if (rows[next]) rows[next].focus();
    event.preventDefault();
  };

  const renderTree = (items: MenuBranch[], listLabel: string) => <ol className="menu-hierarchy" aria-label={listLabel}>
    {items.map((branch) => {
      const expanded = branch.children.length > 0 && (!!term || open.has(branch.key));
      return <li key={branch.key}>
        <div className="menu-tree-line">
          {branch.children.length > 0 && !term ? <button className="menu-disclosure" type="button"
            aria-label={menuText(expanded ? "menu.collapse" : "menu.expand", { name: branch.label })}
            title={menuText(expanded ? "menu.collapse" : "menu.expand", { name: branch.label })}
            aria-expanded={expanded} onClick={() => setOpen((prev) => {
              const next = new Set(prev);
              if (next.has(branch.key)) next.delete(branch.key); else next.add(branch.key);
              return next;
            })}><Icon name="forward" size={12} /></button> : <span className="menu-disclosure-space" />}
          <button className="menu-tree-row" type="button" data-menu-row={branch.key}
            aria-current={selected?.key === branch.key ? "true" : undefined} title={branch.trail.join(" › ")}
            onKeyDown={navigateRows} onClick={() => activate(branch.path)}>
            <Icon name={branch.item.anchor ? "library" : branch.item.page ? "page" : "link"} size={15} />
            <span><bdi>{branch.label}</bdi></span>
            {branch.children.length > 0 && <small aria-hidden="true">{number.format(branch.item.items?.length ?? 0)}</small>}
          </button>
        </div>
        {expanded && renderTree(branch.children, menuText("menu.subLinks", { name: branch.label }))}
      </li>;
    })}
  </ol>;

  const current = selected?.item;
  const path = selected?.path ?? [];
  const position = path[path.length - 1];
  const parent = path.slice(0, -1);
  const siblings = (parent.length ? itemAt(menu, parent)?.items : menu.items) ?? [];
  const savedSection = current?.page && current.anchor ? sectionChoice(current.page, current.anchor) : "";
  const missing = savedSection && !anchors.has(savedSection);
  const id = useId();
  return <>
    <div className="menu-workspace">
      <label htmlFor={id} className="menu-find-label">{menuText("menu.find")}</label>
      <input id={id} type="search" className="menu-find" placeholder={menuText("menu.find")}
        value={query} onChange={(event) => setQuery(event.target.value)} />
      <nav className="menu-tree-pane" ref={treeRef} aria-label={menuText("menu.hierarchy")}>
        {visible.length ? renderTree(visible, menuText("menu.items")) :
          <p role="status" className="menu-workspace-note">{menuText(term ? "menu.noMatches" : "menu.emptyLinks")}</p>}
      </nav>
      <section className="menu-detail" aria-labelledby={title}>
        <h3 id={title}><Icon name="link" size={16} />{menuText("menu.details")}</h3>
        {selected && current ? <>
          <nav className="menu-trail" aria-label={menuText("menu.currentPlacement")}>
            {selected.trail.map((label, level) => level === path.length - 1 ? <bdi key={level} aria-current="location">{label}</bdi> :
              <button type="button" key={level} className="link" onClick={() => activate(path.slice(0, level + 1))} title={label}><bdi>{label}</bdi></button>)}
          </nav>
          <div className="field compact menu-detail-field">
            <label htmlFor={`${id}-label`}>{menuText("menu.labelField")}</label>
            <input id={`${id}-label`} data-menu-label aria-label={menuText("menu.itemLabel", { name: selected.label })}
              value={current.label} onChange={(e) => onChange(updateItem(doc, menu.id, path, { label: e.target.value }))} />
          </div>
          <div className="field compact menu-detail-field">
            <label htmlFor={`${id}-target`}>{menuText("menu.destination")}</label>
            <select id={`${id}-target`} aria-label={menuText("menu.itemLink", { name: selected.label })}
              value={savedSection || current.page || URL_CHOICE} onChange={(event) => {
                const value = event.target.value;
                const [page, anchor] = value.split("#");
                onChange(updateItem(doc, menu.id, path, value === URL_CHOICE ? { url: current.url || "#" } : { page, anchor }));
              }}>
              {doc.pages?.map((p) => <option key={p.id} value={p.id}>{menuText("menu.pageOption", { page: p.title })}</option>)}
              {Array.from(anchors, ([key, a]) => <option key={key} value={key}>
                {menuText("menu.sectionOption", { anchor: a.anchor, page: a.page })}</option>)}
              {missing && <option value={savedSection} disabled>{text("menu.sectionMissing", {
                anchor: current.anchor ?? "", page: pageNames.get(current.page ?? "") ?? current.page ?? "",
              })}</option>}
              <option value={URL_CHOICE}>{menuText("menu.web")}</option>
            </select>
            {!current.page && <input aria-label={menuText("menu.address", { name: selected.label })}
              placeholder={menuText("menu.addressPlaceholder")} value={current.url ?? ""}
              onChange={(event) => onChange(updateItem(doc, menu.id, path, { url: event.target.value }))} />}
          </div>
          <div className="field compact menu-detail-field">
            <label htmlFor={`${id}-under`}>{menuText("menu.placeUnder")}</label>
            <select id={`${id}-under`} value={pathKey(parent)} onChange={(event) => {
              const destination = event.target.value ? event.target.value.split(".").map(Number) : [];
              const result = placeUnder(doc, menu, path, destination);
              apply(result.doc, result.path);
            }}>
              <option value="">{menuText("menu.topLevel")}</option>
              {flat.filter((branch) => canPlaceUnder(menu, path, branch.path)).map((branch) =>
                <option key={branch.key} value={branch.key}>{branch.trail.join(" › ")}</option>)}
            </select>
          </div>
          {path.length > 1 && <LinkText id={id} item={current} inPanel={path.length === 2}
            onChange={(patch) => onChange(updateItem(doc, menu.id, path, patch))} />}
          {path.length === 1 && selected.children.length > 0 && <PanelContent key={`panel:${selected.key}`} id={id} item={current} doc={doc}
            onChange={(patch) => onChange(updateItem(doc, menu.id, path, patch))} />}
          <MenuArtwork key={selected.key} id={id} item={current}
            canUsePanelImage={path.length === 1 && selected.children.length > 0}
            onChange={(patch) => onChange(updateItem(doc, menu.id, path, patch))} />
          <div className="menu-item-tools">
            <button type="button" aria-label={menuText("menu.moveUp", { name: selected.label })} title={text("menu.moveUpTitle")}
              disabled={position === 0} onClick={() => apply(moveItem(doc, menu.id, path, -1), [...parent, position - 1])}>
              <Icon name="up" size={15} />{text("menu.moveUpTitle")}</button>
            <button type="button" aria-label={menuText("menu.moveDown", { name: selected.label })} title={text("menu.moveDownTitle")}
              disabled={position === siblings.length - 1} onClick={() => apply(moveItem(doc, menu.id, path, 1), [...parent, position + 1])}>
              <Icon name="down" size={15} />{text("menu.moveDownTitle")}</button>
            <button type="button" aria-label={menuText("menu.nestNamed", { name: selected.label })} title={menuText("menu.nestTitle")}
              disabled={!canIndent(menu, path)} onClick={() =>
                apply(indentItem(doc, menu.id, path), [...parent, position - 1, siblings[position - 1].items?.length ?? 0])}>
              <Icon name="submenu" size={15} />{menuText("menu.nest")}</button>
            <button type="button" aria-label={menuText("menu.unnestNamed", { name: selected.label })} title={menuText("menu.unnestTitle")}
              disabled={path.length < 2} onClick={() =>
                apply(outdentItem(doc, menu.id, path), [...path.slice(0, -2), parent[parent.length - 1] + 1])}>
              <Icon name="back" size={15} />{menuText("menu.unnest")}</button>
          </div>
          <div className="menu-item-tools menu-item-secondary">
            <button type="button" aria-label={menuText("menu.addSubLink", { name: selected.label })} title={menuText("menu.addSubLinkTitle")}
              disabled={path.length >= MAX_DEPTH || !home} onClick={() => add(path)}>
              <Icon name="new" size={15} />{menuText("menu.addSubLinkShort")}</button>
            <button type="button" className="danger" aria-label={menuText("menu.removeLink", { name: selected.label })}
              onClick={async () => {
                if (selected.children.length && !(await askConfirm(menuText("menu.removeBranchAsk", { name: selected.label }), {
                  ok: menuText("menu.removeLinkShort"), danger: true,
                }))) return;
                const select = siblings.length > 1 ? [...parent, Math.min(position, siblings.length - 2)] : parent;
                apply(removeItem(doc, menu.id, path), select, select.length ? "item" : "search");
              }}><Icon name="trash" size={15} />{menuText("menu.removeLinkShort")}</button>
          </div>
        </> : <p className="menu-workspace-note">{menuText("menu.selectOrAdd")}</p>}
      </section>
    </div>
    <div className="tool-row">
      <button type="button" onClick={() => add([])} disabled={!home}>{menuText("menu.addLink")}</button>
      {unlinked.length > 0 && <button type="button" onClick={() => {
        // One edit keeps adding many pages just as cheap as adding one.
        const next = editMenu(doc, menu.id, (items) => {
          for (const p of unlinked) items.push({ label: p.title, page: p.id });
        });
        apply(next, [menu.items?.length ?? 0]);
      }} title={unlinked.map((p) => p.title).join(", ")}>
        {menuText("menu.addMissing", { count: number.format(unlinked.length) })}</button>}
    </div>
  </>;
}

type ItemFields = { id: string; item: MenuItem; onChange: (patch: Partial<MenuItem>) => void };

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return <div className="field compact menu-detail-field">
    <label htmlFor={id}>{label}</label>
    {children}
    {hint && <small id={`${id}-hint`} className="muted">{hint}</small>}
  </div>;
}

// Words that belong to one link of a submenu.
function LinkText({ id, item, inPanel, onChange }: ItemFields & { inPanel: boolean }) {
  const { menuText } = useMenuText();
  return <>
    <Field id={`${id}-description`} label={menuText("menu.linkDescription")} hint={menuText("menu.linkDescriptionHint")}>
      <input id={`${id}-description`} aria-describedby={`${id}-description-hint`} maxLength={240} value={item.description ?? ""}
        onChange={(event) => onChange({ description: event.target.value || undefined })} />
    </Field>
    {inPanel && <Field id={`${id}-group`} label={menuText("menu.groupTitle")} hint={menuText("menu.groupTitleHint")}>
      <input id={`${id}-group`} aria-describedby={`${id}-group-hint`} maxLength={80} value={item.groupTitle ?? ""}
        onChange={(event) => onChange({ groupTitle: event.target.value || undefined })} />
    </Field>}
  </>;
}

// What an open Mega panel shows beside its links.
function PanelContent({ id, item, doc, onChange }: ItemFields & { doc: Doc }) {
  const { menuText } = useMenuText();
  const panel = item.panel ?? {};
  const set = (patch: MenuPanel) => {
    const next = Object.fromEntries(Object.entries({ ...panel, ...patch }).filter(([, value]) => value)) as MenuPanel;
    onChange({ panel: Object.keys(next).length ? next : undefined });
  };
  const words = (key: "title" | "intro" | "link" | "caption", label: MenuMessage, limit: number, rest: { hint?: MenuMessage; placeholder?: string } = {}) =>
    <Field id={`${id}-panel-${key}`} label={menuText(label)} hint={rest.hint && menuText(rest.hint)}>
      <input id={`${id}-panel-${key}`} aria-describedby={rest.hint && `${id}-panel-${key}-hint`} maxLength={limit}
        placeholder={rest.placeholder} value={panel[key] ?? ""} onChange={(event) => set({ [key]: event.target.value })} />
    </Field>;
  return <details className="menu-artwork" open={!!item.panel || undefined}>
    <summary>{menuText("menu.panel")}</summary>
    <p className="muted small">{menuText("menu.panelHint")}</p>
    {words("title", "menu.panelTitle", 80, { placeholder: item.label })}
    {words("intro", "menu.panelIntro", 240)}
    {words("link", "menu.panelLink", 80, { hint: "menu.panelLinkHint", placeholder: menuText("menu.panelLinkPlaceholder") })}
    {!!item.panelImage && words("caption", "menu.panelCaption", 80)}
    {!!item.panelImage && !!panel.caption && <Field id={`${id}-panel-target`} label={menuText("menu.panelCaptionTarget")}>
      <select id={`${id}-panel-target`} value={panel.captionUrl ? URL_CHOICE : panel.captionPage ?? ""} onChange={(event) => {
        const value = event.target.value;
        set(value === URL_CHOICE ? { captionUrl: "#", captionPage: "" } : { captionPage: value, captionUrl: "" });
      }}>
        <option value="">{menuText("menu.panelCaptionSame")}</option>
        {doc.pages?.map((p) => <option key={p.id} value={p.id}>{menuText("menu.pageOption", { page: p.title })}</option>)}
        <option value={URL_CHOICE}>{menuText("menu.web")}</option>
      </select>
      {!!panel.captionUrl && <input aria-label={menuText("menu.panelCaptionURL")} value={panel.captionUrl}
        onChange={(event) => set({ captionUrl: event.target.value || "#" })} />}
    </Field>}
  </details>;
}

const rasterFile = (name: string) => /^[a-z0-9][a-z0-9._-]*\.(png|jpe?g|webp|gif|avif)$/.test(name) && !name.includes("..");

function MenuArtwork({ id, item, canUsePanelImage, onChange }: {
  id: string; item: MenuItem; canUsePanelImage: boolean;
  onChange: (patch: Pick<MenuItem, "icon" | "panelImage">) => void;
}) {
  const { text, menuText } = useMenuText();
  const assets = useAssetsContext();
  const images = assets?.list.filter((asset) => asset.kind === "image" && rasterFile(asset.name)) ?? [];
  const imageName = assetOf(item.panelImage ?? "");
  const exists = images.some(({ name }) => name === imageName);

  return <details className="menu-artwork">
    <summary>{menuText("menu.artwork")}</summary>
    <p className="muted small">{menuText("menu.artworkHint")}</p>
    <IconField value={item.icon ?? ""} onChange={(icon) => onChange({ icon })} />
    {!!item.icon && <button type="button" onClick={() => onChange({ icon: "" })}>{menuText("menu.removeIcon")}</button>}
    {canUsePanelImage && <div className="field compact menu-detail-field">
      <label htmlFor={`${id}-panel-image`}>{menuText("menu.panelImage")}</label>
      <select id={`${id}-panel-image`} aria-describedby={`${id}-panel-image-hint`} value={imageName}
        onChange={(event) => onChange({ panelImage: event.target.value ? assetRef(event.target.value) : "" })}>
        <option value="">{text("asset.none")}</option>
        {!!imageName && !exists && <option disabled value={imageName}>{menuText("menu.panelImageMissing", { name: imageName })}</option>}
        {images.map(({ name }) => <option value={name} key={name}>{name}</option>)}
      </select>
      <UploadButton kind="image" label={text("asset.uploadEllipsis")} onUploaded={(asset) => { if (rasterFile(asset.name)) onChange({ panelImage: assetRef(asset.name) }); }} />
      {exists && <img className="menu-artwork-preview" src={assets?.url(imageName)} alt="" />}
      <small id={`${id}-panel-image-hint`} className="muted">{menuText("menu.panelImageHint")}</small>
    </div>}
    {!canUsePanelImage && !!item.panelImage && <button type="button"
      onClick={() => onChange({ panelImage: "" })}>{menuText("menu.removePanelImage")}</button>}
  </details>;
}
