import { useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { assetRef, useAssetsContext } from "./assets";
import { galleryCrops, gallerySource as source, type GalleryDraft } from "./galleryModel";

export default function GalleryFields({ draft, onChange }: { draft: GalleryDraft; onChange: (draft: GalleryDraft) => void }) {
  const { text } = useText();
  const assets = useAssetsContext();
  const [query, setQuery] = useState("");
  const images = (assets?.list ?? []).filter(a => a.kind === "image");
  const filtered = images.filter(a => a.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const toggle = (name: string, selected: boolean) => {
    const ref = assetRef(name);
    if (selected && !draft.photos.some(item => source(item) === ref)) {
      onChange({ ...draft, photos: [...draft.photos, { key: ref, node: { type: "image", props: { src: ref } } }] });
    } else if (!selected) {
      onChange({ ...draft, photos: draft.photos.filter(item => source(item) !== ref) });
    }
  };
  const set = (key: string, prop: string, value: string) => onChange({ ...draft, photos: draft.photos.map(item =>
    item.key === key ? { ...item, node: { ...item.node, props: { ...item.node.props, [prop]: value } } } : item) });
  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= draft.photos.length) return;
    const photos = draft.photos.slice();
    [photos[index], photos[target]] = [photos[target], photos[index]];
    onChange({ ...draft, photos });
  };
  return <div className="section-gallery-fields">
    <fieldset className="section-gallery-list">
      <legend>{text("sections.galleryPhotos")}</legend>
      <label className="section-library-category"><span>{text("sections.gallerySearch")}</span>
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      {assets?.error && <p role="status">{assets.error}</p>}
      {!filtered.length && <p>{text(images.length ? "sections.galleryNoMatch" : "sections.galleryNoPhotos")}</p>}
      <div className="section-gallery-options">
        {filtered.map(a => <label className="section-pricing-check" key={a.name}>
          <input type="checkbox" checked={draft.photos.some(item => source(item) === assetRef(a.name))}
            onChange={event => toggle(a.name, event.target.checked)} />{a.name}
        </label>)}
      </div>
    </fieldset>
    {draft.photos.length > 0 && <fieldset className="section-gallery-list">
      <legend>{text("sections.galleryOrder")} ({draft.photos.length})</legend>
      <div className="section-gallery-order">
        {draft.photos.map((item, index) => {
          const name = source(item).split("/").pop() || `${index + 1}`;
          return <fieldset key={item.key} className="section-pricing-group">
            <legend>{name}</legend>
            <label className="section-library-category"><span>{text("sections.galleryCaption")}</span>
              <input value={item.node.props?.caption ?? ""} onChange={event => set(item.key, "caption", event.target.value)} />
            </label>
            <label className="section-library-category"><span>{text("sections.galleryAlt")}</span>
              <input value={item.node.props?.alt ?? ""} onChange={event => set(item.key, "alt", event.target.value)} />
            </label>
            <label className="section-library-category"><span>{text("sections.galleryCrop")}</span>
              <select value={item.node.props?.galleryCrop || "natural"} onChange={event => set(item.key, "galleryCrop", event.target.value)}>
                {galleryCrops.map(crop => <option key={crop} value={crop}>{text(`sections.galleryCrop.${crop}`)}</option>)}
              </select>
            </label>
            <div className="section-pricing-move">
              <button type="button" aria-disabled={index === 0} onClick={() => move(index, -1)}>{text("sections.galleryUp")}</button>
              <button type="button" aria-disabled={index === draft.photos.length - 1} onClick={() => move(index, 1)}>{text("sections.galleryDown")}</button>
              <button type="button" onClick={() => onChange({ ...draft, photos: draft.photos.filter(photo => photo.key !== item.key) })}>{text("sections.galleryRemove")}</button>
            </div>
          </fieldset>;
        })}
      </div>
    </fieldset>}
  </div>;
}
