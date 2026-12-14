import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { askConfirm } from "../dialogs";
import { Desktop, errorMessage, type Asset } from "../api";
import { Icon } from "./icons";

// Design assets (R13): images and videos stored in the project's
// design/assets and referred to as "assets/<name>". The canvas serves them
// from the preview.

export type Assets = {
  list: Asset[];
  error: string;
  // url is where the canvas serves an asset (for thumbnails).
  url: (name: string) => string;
  upload: (file: File) => Promise<Asset | null>;
  remove: (name: string) => Promise<void>;
  refresh: () => Promise<void>;
};

export const AssetsContext = createContext<Assets | null>(null);
export const useAssetsContext = () => useContext(AssetsContext);

export const assetRef = (name: string) => `assets/${name}`;
export const assetOf = (value: string) => (value.startsWith("assets/") ? value.slice("assets/".length) : "");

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
function readBase64(file: File): Promise<string> {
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
  const [bust, setBust] = useState(0);

  const refresh = useCallback(async () => {
    try {
      setList((await Desktop.Assets(dir)) ?? []);
    } catch (e) {
      setError(errorMessage(e));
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
        setBust((b) => b + 1);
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

  const url = useCallback(
    (name: string) => `/preview/${encodeURIComponent(projectId)}/assets/${encodeURIComponent(name)}?b=${bust}`,
    [projectId, bust],
  );
  return { list, error, url, upload, remove, refresh };
}

// UploadButton opens the file chooser and uploads the chosen files.
export function UploadButton(props: { onUploaded?: (a: Asset) => void; label?: string; kind?: UploadKind }) {
  const kind = props.kind ?? "image";
  const assets = useAssetsContext();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  if (!assets) return null;
  return (
    <>
      <button onClick={() => input.current?.click()} disabled={busy}>
        <Icon name="upload" size={16} />{" "}
        {busy ? "Uploading…" : (props.label ?? (kind === "video" ? "Upload video" : kind === "any" ? "Upload" : "Upload image"))}
      </button>
      <input
        ref={input}
        type="file"
        hidden
        multiple
        accept={accepts[kind]}
        aria-label={
          kind === "video"
            ? "Video files"
            : kind === "any"
              ? "Image or video files"
              : kind === "sharing-image"
                ? "Sharing image files"
                : kind === "font"
                  ? "Font files"
                  : "Image files"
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
          if (last) props.onUploaded?.(last);
        }}
      />
    </>
  );
}

const size = (n: number) =>
  n < 1024 ? `${n} B` : n < 1 << 20 ? `${Math.round(n / 1024)} KB` : `${(n / (1 << 20)).toFixed(1)} MB`;

// AssetsPanel (Elements › Images): every image and video in the project,
// with upload, insert and delete.
export function AssetsPanel(props: { onInsert: (ref: string, alt: string, kind: MediaKind) => void }) {
  const assets = useAssetsContext();
  if (!assets) return null;
  return (
    <div className="assets-panel">
      <p className="muted small">
        Images, videos and fonts stored in this project (<code>design/assets</code>). Every export includes them. Images: PNG,
        JPEG, GIF, WebP, AVIF or SVG, up to 10 MB. Videos: MP4 or WebM, up to 50 MB.
      </p>
      <UploadButton kind="any" />
      {assets.error && (
        <p className="banner error small" role="alert">
          {assets.error}
        </p>
      )}
      {assets.list.length === 0 ? (
        <p className="muted">No project files yet.</p>
      ) : (
        <ul className="asset-grid" aria-label="Project files">
          {assets.list.map((a) => (
            <li key={a.name}>
              {a.kind === "font" ? (
                <span className="muted">WOFF2 font</span>
              ) : isVideo(a) ? (
                <video src={assets.url(a.name)} muted preload="metadata" aria-hidden="true" />
              ) : (
                <img src={assets.url(a.name)} alt="" loading="lazy" />
              )}
              <span className="asset-name" title={a.name}>
                {a.name}
              </span>
              <small className="muted">
                {size(a.size)} · {a.uses ? `used ${a.uses}×` : "unused"}
              </small>
              <div className="tool-row">
                {a.kind !== "font" && (
                  <button
                    onClick={() => props.onInsert(assetRef(a.name), "", isVideo(a) ? "video" : "image")}
                    aria-label={`Insert ${a.name}`}
                  >
                    Insert
                  </button>
                )}
                <button
                  className="danger"
                  aria-label={`Delete ${a.name}`}
                  disabled={a.uses > 0}
                  title={a.uses ? "Used by the design: remove those uses first" : `Delete ${a.name}`}
                  onClick={async () =>
                    (await askConfirm(`Delete ${a.name}?`, { ok: "Delete", danger: true })) && assets.remove(a.name)
                  }
                >
                  Delete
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
function MediaField(props: { id: string; value: string; onChange: (v: string) => void; kind: Exclude<UploadKind, "any"> }) {
  const assets = useAssetsContext();
  const current = assetOf(props.value);
  const choice = current || (props.value ? "__url" : "");
  const video = props.kind === "video";
  const sharing = props.kind === "sharing-image";
  return (
    <div className="image-field">
      {current &&
        assets &&
        (video ? (
          <video className="image-thumb" src={assets.url(current)} muted preload="metadata" aria-hidden="true" />
        ) : (
          <img className="image-thumb" src={assets.url(current)} alt="" />
        ))}
      <select
        id={props.id}
        value={choice}
        onChange={(e) => props.onChange(e.target.value === "__url" ? "https://" : e.target.value ? assetRef(e.target.value) : "")}
      >
        <option value="">None</option>
        {assets?.list
          .filter((a) => a.kind !== "font" && isVideo(a) === video && (!sharing || sharingImage(a.name)))
          .map((a) => (
            <option key={a.name} value={a.name}>
              {a.name}
            </option>
          ))}
        {!sharing && <option value="__url">Web address…</option>}
      </select>
      {!sharing && choice === "__url" && (
        <input
          aria-label={video ? "Video web address" : "Image web address"}
          value={props.value}
          placeholder="https://…"
          onChange={(e) => props.onChange(e.target.value)}
        />
      )}
      <UploadButton kind={props.kind} label="Upload…" onUploaded={(a) => props.onChange(assetRef(a.name))} />
    </div>
  );
}

// ImageField: pick an image from the project, upload one, or type a URL.
export const ImageField = (props: { id: string; value: string; onChange: (v: string) => void }) => (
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
  const name = assetOf(props.value);
  const files = assets?.list.filter((asset) => asset.kind === "font") ?? [];
  return (
    <div className="image-field">
      <select
        aria-label={props.label}
        value={name}
        onChange={(e) => props.onChange(e.target.value ? assetRef(e.target.value) : "")}
      >
        <option value="">System fonts only</option>
        {name && !files.some((asset) => asset.name === name) && <option value={name}>{name} (missing)</option>}
        {files.map((asset) => (
          <option key={asset.name} value={asset.name}>
            {asset.name}
          </option>
        ))}
      </select>
      <UploadButton kind="font" label="Upload font…" onUploaded={(asset) => props.onChange(assetRef(asset.name))} />
    </div>
  );
}
