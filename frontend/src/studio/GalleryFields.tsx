import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { assetRef, useAssetsContext } from "./assets";
import { galleryCrops, gallerySource as source, type GalleryDraft } from "./galleryModel";

const photoFiles = ".png,.jpg,.jpeg,.gif,.webp,.avif,.svg,.ico";

export default function GalleryFields({ draft, onChange, onBusyChange }: {
  draft: GalleryDraft;
  onChange: Dispatch<SetStateAction<GalleryDraft>>;
  onBusyChange: (busy: boolean) => void;
}) {
  const { locale, text } = useText();
  const french = locale === "fr";
  const input = useRef<HTMLInputElement>(null);
  const mounted = useRef(false);
  const [busy, setBusy] = useState(false);
  const [skipped, setSkipped] = useState(0);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; onBusyChange(false); };
  }, [onBusyChange]);
  const assets = useAssetsContext();
  const [query, setQuery] = useState("");
  const addLocal = async (files: File[]) => {
    if (!assets || !files.length || busy) return;
    setBusy(true);
    onBusyChange(true);
    setSkipped(0);
    try {
      const refs = new Set<string>();
      let failed = 0;
      // Preserve chooser order. Validate through the same project media API;
      // this only stages references and does not insert the section.
      for (const file of files) {
        if (!mounted.current) return;
        const ext = /\.[^.]+$/.exec(file.name)?.[0].toLowerCase();
        const asset = ext && photoFiles.split(",").includes(ext) ? await assets.upload(file) : null;
        if (asset?.kind === "image") refs.add(assetRef(asset.name));
        else failed++;
      }
      if (!mounted.current) return;
      setSkipped(failed);
      if (refs.size) {
        setQuery("");
        onChange(latest => {
          const present = new Set(latest.photos.map(source));
          return { ...latest, photos: [...latest.photos, ...[...refs].filter(ref => !present.has(ref))
            .map(ref => ({ key: ref, node: { type: "image", props: { src: ref } } }))] };
        });
      }
    } finally {
      if (mounted.current) {
        setBusy(false);
        onBusyChange(false);
      }
    }
  };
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
      {assets && <>
        <button type="button" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? text("asset.uploading") : french ? "Ajouter des photos…" : "Upload photos…"}
        </button>
        <input ref={input} type="file" hidden multiple disabled={busy} accept={photoFiles}
          aria-label={text("asset.filesImage")} onChange={event => {
            const files = [...(event.currentTarget.files ?? [])];
            event.currentTarget.value = "";
            void addLocal(files);
          }} />
        <p className="section-pricing-hint">{french ? "Les fichiers restent dans les médias du projet, même si vous fermez cette fenêtre." : "Files stay in project media even if you close without applying."}</p>
        {skipped > 0 && <p role="status">{french
          ? skipped === 1 ? "Impossible d’ajouter un fichier à la galerie." : `${skipped} fichiers n’ont pas été ajoutés à la galerie.`
          : skipped === 1 ? "1 file could not be added to the gallery." : `${skipped} files could not be added to the gallery.`}</p>}
      </>}
      <label className="section-library-category"><span>{text("sections.gallerySearch")}</span>
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      {assets?.error && <p role="status">{assets.error}</p>}
      {!filtered.length && <p>{images.length ? text("sections.galleryNoMatch")
        : french ? "Aucune photo dans ce projet. Vous pouvez en ajouter ici." : "No project photos yet. You can upload them here."}</p>}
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
