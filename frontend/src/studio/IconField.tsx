import { useId, useState } from "react";
import glyphs from "../../../internal/domain/design/icons.json";
import { assetRef, useAssetsContext } from "./assets";
import { ToolDialog } from "./ToolDialog";
import { iconLabels } from "./iconLabels";
import { useText } from "../i18n/InterfaceLanguage";

const labels = {
  "arrow-left": "Left arrow",
  "arrow-right": "Right arrow",
  calendar: "Calendar",
  cart: "Cart",
  chat: "Chat",
  check: "Check mark",
  clock: "Clock",
  globe: "Globe",
  heart: "Heart",
  home: "Home",
  info: "Information",
  leaf: "Leaf",
  mail: "Mail",
  "map-pin": "Map pin",
  phone: "Phone",
  search: "Search",
  "shape-circle": "Circle",
  "shape-diamond": "Diamond",
  "shape-flag": "Flag",
  "shape-wave": "Wave",
  star: "Star",
  user: "User",
} as Record<string, string>;

const names = Object.keys(glyphs).sort() as (keyof typeof glyphs)[];
export const shapeNames = ["shape-wave", "shape-flag", "shape-circle", "shape-diamond"] as const;
/** An icon's name in the interface language. */
export const useGlyphLabel = () => {
  const { caption, locale } = useText();
  return (name: string) => iconLabels[name]?.[locale === "fr" ? 1 : 0] ?? caption(labels[name] ?? name);
};

export function Glyph({ name, size = 18 }: { name: keyof typeof glyphs; size?: number }) {
  // Only build-time SVG from the shared catalogue, never project content.
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"
    dangerouslySetInnerHTML={{ __html: glyphs[name] }} />;
}

export function IconField({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const { text } = useText();
  const glyphLabel = useGlyphLabel();
  const assets = useAssetsContext();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string[]>([]);
  const custom = (assets?.list ?? []).filter(a => /^icon-[a-z0-9][a-z0-9._-]*[.]svg$/.test(a.name));
  const [query, setQuery] = useState("");
  const [library, setLibrary] = useState(false);
  const [category, setCategory] = useState("all");
  const id = useId();
  const selected = names.find((name) => name === value);
  const selectedCustom = custom.find(asset => assetRef(asset.name) === value);
  const customLabel = (name: string) => name.slice(5, -4).replace(/[-_]+/g, " ");
  const customPic = (name: string) => <img className="icon-asset-thumbnail" src={assets!.url(name)} alt="" />;
  const upload = async (files: File[]) => {
    if (!assets || !files.length || busy) return;
    setBusy(true);
    setFailed([]);
    const rejected: string[] = [];
    for (const file of files.slice(0, 50)) {
      const slug = file.name.slice(0,-4).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,70);
      if (!file.name.toLowerCase().endsWith(".svg") || !slug || file.size > 65536 ||
        !(await assets.upload(new File([file], `icon-${slug}.svg`, { type: "image/svg+xml" })))) rejected.push(file.name);
    }
    rejected.push(...files.slice(50).map(f => f.name));
    setFailed(rejected);
    setCategory("imported");
    setQuery("");
    setBusy(false);
  };
  const options = (full: boolean) => {
    const search = query.trim().toLocaleLowerCase();
    const choices = names.filter(name =>
      (!full || category === "all" || (category === "shapes" && name.startsWith("shape-")) || (category === "symbols" && !name.startsWith("shape-"))) &&
      [name, labels[name] ?? iconLabels[name][0], glyphLabel(name)].some(label => label.toLocaleLowerCase().includes(search)));
    const uploaded = !full || category === "all" || category === "imported" ?
      custom.filter(asset => [asset.name, customLabel(asset.name)].some(label => label.toLocaleLowerCase().includes(search))) : [];
    return choices.length || uploaded.length ? (
      <div className="inspector-icon-options" role="radiogroup" aria-label={text("inspector.chooseIcon")}>
        {uploaded.map(asset => (
          <label key={asset.name}>
            <input type="radio" name={id + (full ? "-library" : "-quick")} value={assetRef(asset.name)}
              checked={assetRef(asset.name) === value}
              onChange={() => { onChange(assetRef(asset.name)); if (full) setLibrary(false); }} />
            <span>{customPic(asset.name)} {customLabel(asset.name)}</span>
          </label>
        ))}
        {choices.map(name => (
          <label key={name}>
            <input type="radio" name={id + (full ? "-library" : "-quick")} value={name} checked={name === value}
              onChange={() => { onChange(name); if (full) setLibrary(false); }} />
            <span><Glyph name={name} /> {glyphLabel(name)}</span>
          </label>
        ))}
      </div>
    ) : <p role="status">{text("icon.noResults")}</p>;
  };
  const searchBox = (full: boolean) => (
    <input id={id + (full ? "-search-library" : "-search-quick")} type="search" value={query}
      aria-label={text("icon.search")} placeholder={text("icon.search")} onChange={e => setQuery(e.target.value)} />
  );
  return (
    <>
      <details className="inspector-icons">
        <summary>
          <span>{text("inspector.chooseIcon")}</span>
          {selected && <span className="inspector-current-icon"><Glyph name={selected} /> {glyphLabel(selected)}</span>}
          {selectedCustom && <span className="inspector-current-icon">{customPic(selectedCustom.name)} {customLabel(selectedCustom.name)}</span>}
        </summary>
        {searchBox(false)}
        <div className="icon-quick-results">{options(false)}</div>
        <button type="button" aria-haspopup="dialog" onClick={() => { setCategory("all"); setQuery(""); setLibrary(true); }}>
          {text("icon.browse")}
        </button>
      </details>
      {library && <ToolDialog title={text("icon.library")} size="gallery" stable icon="star"
        focusId={id + "-search-library"} onClose={() => setLibrary(false)}>
        <div className="icon-library-controls">
          {searchBox(true)}
          <label>{text("icon.category")}
            <select value={category} onChange={e => setCategory(e.target.value)}>
              <option value="all">{text("icon.all")}</option>
              <option value="symbols">{text("icon.symbols")}</option>
              <option value="shapes">{text("shapes.title")}</option>
              <option value="imported">{text("icon.imported")}</option>
            </select>
          </label>
        </div>
        {assets && <div className="field icon-import">
          <label>{text("icon.import")} <input type="file" accept=".svg" multiple disabled={busy}
            onChange={e => { const files = Array.from(e.currentTarget.files ?? []); e.currentTarget.value = ""; void upload(files); }} /></label>
          <small>{text("icon.importHint")}</small>
          {busy && <small role="status">{text("icon.importing")}</small>}
          {failed.length > 0 && <small role="alert">{text("icon.importFailed", { names: failed.join(", ") })}</small>}
        </div>}
        <div className="icon-library-results">{options(true)}</div>
      </ToolDialog>}
    </>
  );
}
