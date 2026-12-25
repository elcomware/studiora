import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { askConfirm } from "../dialogs";
import { Desktop, errorMessage, type Asset } from "../api";
import { Icon } from "./icons";
import { useText } from "../i18n/InterfaceLanguage";

// Design assets (R13): images and videos stored in the project's
// design/assets and referred to as "assets/<name>". The canvas serves them
// from the preview.

export type Assets = {
  list: Asset[];
  error: string;
  // Full-size media for the canvas or an explicitly selected asset.
  url: (name: string) => string;
  thumbnail: (asset: Asset) => string | undefined;
  upload: (file: File) => Promise<Asset | null>;
  remove: (name: string) => Promise<void>;
  refresh: () => Promise<void>;
};

export const AssetsContext = createContext<Assets | null>(null);
export const useAssetsContext = () => useContext(AssetsContext);

export const assetRef = (name: string) => `assets/${name}`;
export const assetOf = (value: string) => (value.startsWith("assets/") ? value.slice("assets/".length) : "");

export function isMediaWebAddress(value: string): boolean {
  if (!/^https?:\/\/[^/\s]/i.test(value)) return false;
  try {
    const url = new URL(value);
    return !!url.hostname && !url.username && !url.password;
  } catch {
    return false;
  }
}

export type MediaKind = "image" | "video";
type UploadKind = MediaKind | "sharing-image" | "font" | "any";
const accepts: Record<UploadKind, string> = {
  image: ".png,.jpg,.jpeg,.gif,.webp,.avif,.svg,.ico",
  video: ".mp4,.webm,.ogv",
  "sharing-image": ".png,.jpg,.jpeg,.webp",
  font: ".woff2",
  any: ".png,.jpg,.jpeg,.gif,.webp,.avif,.svg,.ico,.mp4,.webm,.ogv",
};
const isVideo = (a: Asset) => a.kind === "video";
const sharingImage = (name: string) => /\.(?:png|jpe?g|webp)$/i.test(name);

// readBase64 reads a file as base64, the form JSON carries bytes in.
export function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ""));
    r.onerror = () => reject(r.error ?? new Error("could not read the file"));
    r.readAsDataURL(file);
  });
}

// useAssets keeps the asset list of a project. revision: refresh after
// each save, since use counts change with the design.
export function useAssets(dir: string, projectId: string, revision: number): Assets {
  const [list, setList] = useState<Asset[]>([]);
  const [error, setError] = useState("");
  const listing = useRef(0);

  const refresh = useCallback(async () => {
    const version = ++listing.current;
    try {
      const next = await Desktop.Assets(dir);
      if (listing.current === version) setList(next ?? []);
    } catch (e) {
      if (listing.current === version) setError(errorMessage(e));
    }
  }, [dir]);

  useEffect(() => {
    refresh();
  }, [refresh, revision]);

  const upload = useCallback(
    async (file: File) => {
      setError("");
      try {
        const a = await Desktop.AddAsset(dir, file.name, await readBase64(file));
        await refresh();
        return a;
      } catch (e) {
        setError(`${file.name}: ${errorMessage(e)}`);
        return null;
      }
    },
    [dir, refresh],
  );

  const remove = useCallback(
    async (name: string) => {
      setError("");
      try {
        await Desktop.RemoveAsset(dir, name);
        await refresh();
      } catch (e) {
        setError(errorMessage(e));
      }
    },
    [dir, refresh],
  );

  const root = `/preview/${encodeURIComponent(projectId)}`;
  const url = useCallback((name: string) => `${root}/assets/${encodeURIComponent(name)}`, [root]);
  const thumbnail = useCallback(
    (asset: Asset) => projectId && asset.thumbnailKey
      ? `${root}/thumbnails/${encodeURIComponent(asset.name)}?v=${asset.thumbnailKey}`
      : undefined,
    [projectId, root],
  );
  return { list, error, url, thumbnail, upload, remove, refresh };
}

// UploadButton opens the file chooser and uploads the chosen files.
export function UploadButton(props: { onUploaded?: (a: Asset) => void; label?: string; kind?: UploadKind }) {
  const { text } = useText();
  const kind = props.kind ?? "image";
  const assets = useAssetsContext();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const onUploaded = useRef(props.onUploaded);
  // A media upload can finish after autosave or another edit. Apply it
  // using the mounted field's current document, not its old callback.
  // A field removed or switched away from during the upload leaves the
  // file in Media without changing a different block.
  useLayoutEffect(() => {
    onUploaded.current = props.onUploaded;
    return () => { onUploaded.current = undefined; };
  }, [props.onUploaded]);
  if (!assets) return null;
  return (
    <>
      <button type="button" onClick={() => input.current?.click()} disabled={busy}>
        <Icon name="upload" size={16} />{" "}
        {busy
          ? text("asset.uploading")
          : (props.label ?? text(kind === "video" ? "asset.uploadVideo" : kind === "any" ? "asset.upload" : "asset.uploadImage"))}
      </button>
      <input
        ref={input}
        type="file"
        hidden
        multiple
        accept={accepts[kind]}
        aria-label={
          kind === "video"
            ? text("asset.filesVideo")
            : kind === "any"
              ? text("asset.filesMedia")
              : kind === "sharing-image"
                ? text("asset.filesSharing")
                : kind === "font"
                  ? text("asset.filesFont")
                  : text("asset.filesImage")
        }
        onChange={async (e) => {
          const files = [...(e.target.files ?? [])].filter((file) => {
            if (kind === "sharing-image") return sharingImage(file.name);
            if (kind === "font") return /\.woff2$/i.test(file.name);
            return true;
          });
          e.target.value = "";
          setBusy(true);
          let last: Asset | null = null;
          for (const f of files) last = (await assets.upload(f)) ?? last;
          setBusy(false);
          if (last) onUploaded.current?.(last);
        }}
      />
    </>
  );
}

// AssetsPanel (Elements › Images): every image and video in the project,
// with upload, insert and delete.
function TileThumbnail(props: { url?: string; video: boolean }) {
  const [failed, setFailed] = useState(false);
  if (!props.url || failed) {
    return <span className="asset-placeholder" aria-hidden="true"><Icon name={props.video ? "video" : "image"} size={22} /></span>;
  }
  return <img src={props.url} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />;
}

export function AssetsPanel(props: { onInsert: (ref: string, alt: string, kind: MediaKind) => void }) {
  const assets = useAssetsContext();
  const { text, number } = useText();
  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return text("asset.bytes", { amount: number.format(bytes) });
    if (bytes < 1 << 20) return text("asset.kilobytes", { amount: number.format(Math.round(bytes / 1024)) });
    return text("asset.megabytes", { amount: number.format(Math.round((bytes / (1 << 20)) * 10) / 10) });
  };
  if (!assets) return null;
  return (
    <div className="assets-panel">
      <div className="assets-top">
        <p className="muted small">{text("asset.blurb", { path: "design/assets" })}</p>
        <UploadButton kind="any" />
      </div>
      {assets.error && (
        <p className="banner error small" role="alert">
          {assets.error}
        </p>
      )}
      {assets.list.length === 0 ? (
        <p className="muted">{text("asset.empty")}</p>
      ) : (
        <ul className="asset-grid" aria-label={text("asset.projectFiles")}>
          {assets.list.map((a) => (
            <li key={a.name}>
              {a.kind === "font" ? (
                <span className="asset-placeholder"><Icon name="font" size={22} /><span className="muted">{text("asset.woff2")}</span></span>
              ) : <TileThumbnail key={a.thumbnailKey} url={assets.thumbnail(a)} video={isVideo(a)} />}
              <span className="asset-name" title={a.name}>
                {a.name}
              </span>
              <small className="muted">
                {formatFileSize(a.size)} · {a.uses ? text("asset.used", { count: number.format(a.uses) }) : text("asset.unused")}
              </small>
              <div className="tool-row">
                {a.kind !== "font" && (
                  <button
                    onClick={() => props.onInsert(assetRef(a.name), "", isVideo(a) ? "video" : "image")}
                    aria-label={text("asset.insertNamed", { name: a.name })}
                  >
                    {text("asset.insert")}
                  </button>
                )}
                <button
                  className="token-remove"
                  aria-label={text("asset.deleteNamed", { name: a.name })}
                  disabled={a.uses > 0}
                  title={a.uses ? text("asset.inUse") : text("asset.deleteNamed", { name: a.name })}
                  onClick={async () =>
                    (await askConfirm(text("asset.deleteQuestion", { name: a.name }), {
                      ok: text("asset.delete"),
                      danger: true,
                    })) && assets.remove(a.name)
                  }
                >
                  <Icon name="trash" size={16} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// MediaField: pick an image or video from the project, upload one, or
// type a web address.
function MediaField(props: { id: string; value: string; onChange: (v: string) => void; kind: Exclude<UploadKind, "any">; required?: boolean; showUploadError?: boolean }) {
  const assets = useAssetsContext();
  const { text } = useText();
  const current = assetOf(props.value);
  const [editingWeb, setEditingWeb] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  // Undo or another command can restore a file while this field is mounted.
  useEffect(() => {
    if (current) {
      setEditingWeb(false);
      setDraft(null);
    }
  }, [current]);
  const choice = editingWeb ? "__url" : current || (props.value ? "__url" : "");
  const webValue = draft ?? (current ? "" : props.value);
  const webInvalid = !!props.required && draft !== null && !isMediaWebAddress(webValue.trim());
  const choose = (value: string) => {
    setDraft(null);
    setEditingWeb(value === "__url");
    if (value === "__url") {
      // A required media element keeps the last valid file while the
      // user replaces its address. The picker can start an empty draft.
      if (!props.required) props.onChange("");
    } else {
      props.onChange(value ? assetRef(value) : "");
    }
  };
  const video = props.kind === "video";
  const sharing = props.kind === "sharing-image";
  const selected = assets?.list.find((a) => a.name === current);
  const selectedThumbnail = selected && assets?.thumbnail(selected);
  return (
    <div className="image-field">
      {current &&
        assets &&
        (video ? (
          <video className="image-thumb" src={assets.url(current)} muted preload="metadata" aria-hidden="true" />
        ) : (
          <img className="image-thumb" src={selectedThumbnail ?? assets.url(current)} alt=""
            onError={(e) => {
              const original = assets.url(current);
              if (e.currentTarget.getAttribute("src") !== original) e.currentTarget.src = original;
            }}
          />
        ))}
      <select
        id={props.id}
        value={choice}
        onChange={(e) => choose(e.currentTarget.value)}
      >
        <option value="" disabled={props.required}>{text(props.required ? "asset.chooseSource" : "asset.none")}</option>
        {assets?.list
          .filter((a) => a.kind !== "font" && isVideo(a) === video && (!sharing || sharingImage(a.name)))
          .map((a) => (
            <option key={a.name} value={a.name}>
              {a.name}
            </option>
          ))}
        {!sharing && <option value="__url">{text("asset.url")}</option>}
      </select>
      {!sharing && choice === "__url" && (
        <input
          aria-label={text(video ? "asset.videoURL" : "asset.imageURL")}
          value={webValue}
          placeholder="https://…"
          aria-invalid={webInvalid || undefined}
          aria-describedby={webInvalid ? `${props.id}-address-hint` : undefined}
          onChange={(e) => {
            const value = e.currentTarget.value;
            const clean = value.trim();
            const commit = !props.required || isMediaWebAddress(clean);
            setDraft(commit && clean === value ? null : value);
            setEditingWeb(true);
            if (commit) props.onChange(clean);
          }}
        />
      )}
      <UploadButton kind={props.kind} label={text("asset.uploadEllipsis")} onUploaded={(a) => choose(a.name)} />
      {webInvalid && <small id={`${props.id}-address-hint`} className="muted">{text("asset.addressHint")}</small>}
      {(props.showUploadError || props.required) && assets?.error && <p className="banner error small" role="alert">{assets.error}</p>}
    </div>
  );
}

// ImageField: pick an image from the project, upload one, or type a URL.
export const ImageField = (props: { id: string; value: string; onChange: (v: string) => void; required?: boolean; showUploadError?: boolean }) => (
  <MediaField {...props} kind="image" />
);

// ShareImageField uses a local image small enough to include in an export.
export const ShareImageField = (props: { id: string; value: string; onChange: (v: string) => void }) => (
  <MediaField {...props} kind="sharing-image" />
);

// VideoField: the same for the video element's file (MP4 or WebM).
export const VideoField = (props: { id: string; value: string; onChange: (v: string) => void }) => (
  <MediaField {...props} kind="video" />
);

// FontFileField offers only local files. The foundry/source licence stays
// the owner's responsibility; Studio never downloads a remote resource.
export function FontFileField(props: { label: string; value: string; onChange: (v: string) => void }) {
  const assets = useAssetsContext();
  const { text } = useText();
  const name = assetOf(props.value);
  const files = assets?.list.filter((asset) => asset.kind === "font") ?? [];
  return (
    <div className="image-field">
      <select
        aria-label={props.label}
        value={name}
        onChange={(e) => props.onChange(e.target.value ? assetRef(e.target.value) : "")}
      >
        <option value="">{text("asset.systemFonts")}</option>
        {name && !files.some((asset) => asset.name === name) && <option value={name}>{text("asset.missing", { name })}</option>}
        {files.map((asset) => (
          <option key={asset.name} value={asset.name}>
            {asset.name}
          </option>
        ))}
      </select>
      <UploadButton kind="font" label={text("asset.uploadFont")} onUploaded={(asset) => props.onChange(assetRef(asset.name))} />
    </div>
  );
}
