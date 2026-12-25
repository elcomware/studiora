import { useEffect, useId, useRef, useState } from "react";
import { Desktop, errorMessage, type DownloadFile } from "../api";
import { useText } from "../i18n/InterfaceLanguage";
import { readBase64 } from "./assets";
import { Icon } from "./icons";
import { ToolDialog } from "./ToolDialog";
import "./download-picker.css";

const copy = {
  en: {
    title: "Choose downloads", hint: "Files stay in this project. Only selected files on published pages are included in exports.",
    upload: "Upload PNG, JPEG or PDF", limit: "Up to 5 MiB per file. You can select up to 32 files.",
    loading: "Loading project files…", empty: "No files stored yet.",
    apply: "Apply selection", unavailable: "File not found in this project",
    upper: "Move up", lower: "Move down", invalid: "Choose a PNG, JPEG or PDF up to 5 MiB.",
    mismatch: "This list changed. Close and reopen the picker.",
    bytes: "bytes", modified: "Modified", stored: "Project downloads", retry: "Retry",
    one: "Choose a file to download", useOne: "Use this file", words: "Text of the link", limitOne: "Up to 5 MiB per file.",
  },
  fr: {
    title: "Choisir les téléchargements", hint: "Les fichiers restent dans ce projet. Seuls les fichiers sélectionnés sur les pages publiées sont exportés.",
    upload: "Importer un PNG, JPEG ou PDF", limit: "Jusqu’à 5 Mio par fichier. Vous pouvez sélectionner jusqu’à 32 fichiers.",
    loading: "Chargement des fichiers du projet…", empty: "Aucun fichier stocké.",
    apply: "Appliquer la sélection", unavailable: "Fichier introuvable dans ce projet",
    upper: "Déplacer vers le haut", lower: "Déplacer vers le bas", invalid: "Choisissez un fichier PNG, JPEG ou PDF de 5 Mio maximum.",
    mismatch: "Cette liste a changé. Fermez puis rouvrez la fenêtre.",
    bytes: "octets", modified: "Modifié", stored: "Téléchargements du projet", retry: "Réessayer",
    one: "Choisir un fichier à télécharger", useOne: "Utiliser ce fichier", words: "Texte du lien", limitOne: "Jusqu’à 5 Mio par fichier.",
  },
} as const;

const maximum = 32;

/** Chooses the files of a download list, or with `single` the one file of a button. */
export default function DownloadPicker({ dir, initial, labels = {}, single = false, onClose, onApply }: {
  dir: string; initial: string[]; labels?: Record<string, string>; single?: boolean;
  onClose: () => void; onApply: (selection: string[], labels: Record<string, string>) => boolean;
}) {
  const { text, locale, number } = useText();
  const c = copy[locale];
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  const input = useRef<HTMLInputElement>(null);
  const active = useRef(true);
  const id = useId();
  const [catalog, setCatalog] = useState<DownloadFile[] | null>(null);
  const [selected, select] = useState(initial);
  const [words, setWords] = useState(labels);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const refresh = async () => {
    setError("");
    try {
      const list = await Desktop.DownloadFiles(dir);
      if (active.current) setCatalog(list ?? []);
    } catch (err) {
      if (active.current) setError(errorMessage(err));
    }
  };
  useEffect(() => {
    active.current = true;
    void refresh();
    return () => { active.current = false; };
  }, [dir]);

  const upload = async (file: File | undefined) => {
    if (!file || uploading) return;
    if (!/\.(?:png|jpe?g|pdf)$/i.test(file.name) || file.size > 5 * 1024 * 1024) {
      setError(c.invalid);
      return;
    }
    setError("");
    setUploading(true);
    try {
      const stored = await Desktop.AddDownloadFile(dir, file.name, await readBase64(file));
      await refresh();
      if (single && active.current && stored?.name) select([stored.name]);
    } catch (err) {
      if (active.current) setError(`${file.name}: ${errorMessage(err)}`);
    } finally {
      if (active.current) setUploading(false);
    }
  };
  const move = (index: number, by: -1 | 1) => select(prev => {
    const next = [...prev], adjacent = index + by;
    if (adjacent < 0 || adjacent >= next.length) return prev;
    [next[index], next[adjacent]] = [next[adjacent], next[index]];
    return next;
  });

  const files = new Map((catalog ?? []).map(file => [file.name, file] as const));
  const ordered = [...selected, ...(catalog ?? []).map(file => file.name).filter(name => !selected.includes(name))];
  const close = () => { if (!uploading) onClose(); };
  return <ToolDialog title={single ? c.one : c.title} hint={c.hint} icon="export" onClose={close} closeDisabled={uploading}
    actions={<>
      <button type="button" onClick={close} disabled={uploading}>{text("common.cancel")}</button>
      <button type="button" className="primary" disabled={catalog === null || uploading || single && !selected.length} onClick={() => {
        const kept = selected.flatMap(name => words[name]?.trim() ? [[name, words[name].trim()]] : []);
        if (!onApply(selected, Object.fromEntries(kept))) setError(c.mismatch);
      }}>{single ? c.useOne : c.apply}</button>
    </>}>
    <div className="download-picker-toolbar">
      <input ref={input} type="file" accept=".png,.jpg,.jpeg,.pdf" hidden onChange={event => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        void upload(file);
      }} />
      <button type="button" disabled={uploading || catalog === null} aria-describedby={`${id}-limit`} onClick={() => input.current?.click()}>
        <Icon name="upload" size={15} /> {c.upload}
      </button>
      <p className="small muted" id={`${id}-limit`}>{single ? c.limitOne : c.limit}</p>
    </div>
    {error && <p role="alert" className="error">{error}</p>}
    {error && catalog === null && <button type="button" onClick={() => void refresh()}>{c.retry}</button>}
    {(catalog === null && !error || uploading) && <p role="status" className="small muted">{c.loading}</p>}
    {catalog?.length === 0 && selected.length === 0 && <p className="small muted">{c.empty}</p>}
    {ordered.length > 0 && <ul className="download-picker-rows" aria-label={c.stored}>
      {ordered.map(name => {
        const file = files.get(name), position = selected.indexOf(name), checked = position >= 0;
        const timestamp = file && new Date(String(file.modified));
        const format = file?.mime === "application/pdf" ? "PDF" : file?.mime === "image/jpeg" ? "JPEG" : "PNG";
        return <li key={name} className="download-picker-row">
          <label className="download-picker-choice">
            <input type={single ? "radio" : "checkbox"} name={single ? `${id}-file` : undefined} aria-label={name} checked={checked}
              disabled={uploading || !checked && (!file || !single && selected.length >= maximum)}
              onChange={event => {
                const checked = event.currentTarget.checked;
                if (single) select([name]);
                else select(current => checked ? [...current, name] : current.filter(value => value !== name));
              }} />
            <Icon name="file" size={16} />
            <span>
              <span className="download-picker-name">{name}</span>
              <small className="muted">{file ? `${format} · ${number.format(file.size)} ${c.bytes}` +
                (timestamp && !Number.isNaN(timestamp.valueOf()) ? ` · ${c.modified} ${date.format(timestamp)}` : "") : c.unavailable}</small>
            </span>
          </label>
          {checked && !single && <label className="download-picker-words"><span>{c.words}</span>
            <input value={words[name] ?? ""} maxLength={200} placeholder={name} disabled={uploading} aria-label={`${c.words}: ${name}`}
              onChange={event => { const value = event.currentTarget.value; setWords(current => ({ ...current, [name]: value })); }} />
          </label>}
          {checked && !single && <div className="download-picker-order">
            <button type="button" aria-label={`${c.upper}: ${name}`} title={c.upper} disabled={position === 0 || uploading} onClick={() => move(position,-1)}>↑</button>
            <button type="button" aria-label={`${c.lower}: ${name}`} title={c.lower} disabled={position === selected.length - 1 || uploading} onClick={() => move(position,1)}>↓</button>
          </div>}
        </li>;
      })}
    </ul>}
  </ToolDialog>;
}
