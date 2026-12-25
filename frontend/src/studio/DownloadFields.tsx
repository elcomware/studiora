import "./download-picker.css";
import { lazy, Suspense, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { getNode, setProp, type DNode, type Doc } from "./doc";
import { Icon } from "./icons";

const DownloadPicker = lazy(() => import("./DownloadPicker"));

const words = {
  en: {
    choose: "Choose a file…", change: "Change the file", none: "Do not download a file",
    open: "Open instead of download", openHint: "The file opens in a new tab. Visitors can still save it.",
    list: "Choose which project files appear in this list.", pick: "Choose downloads",
    size: "Show the type and size", date: "Show the date",
  },
  fr: {
    choose: "Choisir un fichier…", change: "Changer de fichier", none: "Ne pas télécharger de fichier",
    open: "Ouvrir au lieu de télécharger", openHint: "Le fichier s’ouvre dans un nouvel onglet. Les visiteurs peuvent toujours l’enregistrer.",
    list: "Choisissez les fichiers du projet à afficher dans cette liste.", pick: "Choisir les téléchargements",
    size: "Afficher le type et la taille", date: "Afficher la date",
  },
};

type Props = {
  dir: string; node: DNode; path: string; latest: () => Doc | null; onChange: (doc: Doc, select?: string) => void;
};

// The picker waits for uploads, so it writes only to the element it opened
// for, and only while that element still holds what the picker started from.
function useDownloads({ node, path, latest, onChange }: Props, keys: string[]) {
  const [opened, setOpened] = useState<string[]>();
  const held = (from?: DNode) => keys.map(key => from?.props?.[key] ?? "");
  const write = (values: Record<string, string>) => {
    let next = latest();
    if (!next || getNode(next, path)?.type !== node.type) return false;
    for (const [key, value] of Object.entries(values)) next = setProp(next, path, key, value);
    onChange(next, path);
    return true;
  };
  return {
    opened, open: () => setOpened(held(node)), close: () => setOpened(undefined), write,
    apply: (values: Record<string, string>) => {
      const doc = latest(), now = held(doc ? getNode(doc, path) : undefined);
      if (!opened || now.some((value, i) => value !== opened[i])) return false;
      if (Object.entries(values).some(([key, value]) => value !== (node.props?.[key] ?? "")) && !write(values)) return false;
      setOpened(undefined);
      return true;
    },
  };
}

/** A button's file: chosen from the project, uploaded, or none. */
export function DownloadButtonField(props: Props & { label: string }) {
  const { text, locale } = useText();
  const c = words[locale];
  const downloads = useDownloads(props, ["download"]);
  const name = props.node.props?.download ?? "";
  return <>
    <div className="field compact" role="group" aria-label={props.label}>
      <span className="download-field-label">{props.label}</span>
      <div className="download-field-row">
        <button type="button" aria-haspopup="dialog" title={name ? c.change : undefined} onClick={downloads.open}>
          <Icon name="file" size={15} /> {name || c.choose}
        </button>
        {name && <button type="button" aria-label={c.none} title={c.none} onClick={() => downloads.write({ download: "" })}><Icon name="trash" size={14} /></button>}
      </div>
    </div>
    {name && <label className="section-pricing-check" title={c.openHint}>
      <input type="checkbox" checked={props.node.props?.downloadOpen === "true"}
        onChange={event => downloads.write({ downloadOpen: event.currentTarget.checked ? "true" : "" })} /> {c.open}
    </label>}
    {downloads.opened && <Suspense fallback={<p className="muted small" role="status">{text("project.loading")}</p>}>
      <DownloadPicker single dir={props.dir} initial={name ? [name] : []} onClose={downloads.close}
        onApply={([file]) => downloads.apply({ download: file })} />
    </Suspense>}
  </>;
}

function savedJSON<T>(raw: string | undefined, fits: (value: unknown) => value is T, empty: T): T {
  // The backend only saves valid values; let the author repair older ones.
  try { const value: unknown = JSON.parse(raw || "null"); return fits(value) ? value : empty; } catch { return empty; }
}
const isNames = (value: unknown): value is string[] => Array.isArray(value) && value.every(name => typeof name === "string");
const isLabels = (value: unknown): value is Record<string, string> =>
  !!value && typeof value === "object" && !Array.isArray(value) && Object.values(value).every(label => typeof label === "string");

/** The files of a download list, their words, and what stands beside them. */
export function DownloadListFields(props: Props) {
  const { text, locale } = useText();
  const c = words[locale];
  const downloads = useDownloads(props, ["downloadSelection", "downloadLabels"]);
  const p = props.node.props ?? {};
  const names = savedJSON(p.downloadSelection, isNames, []), labels = savedJSON(p.downloadLabels, isLabels, {});
  return <div className="field compact">
    <p className="muted small">{c.list}</p>
    <button type="button" aria-haspopup="dialog" onClick={downloads.open}><Icon name="export" size={15} /> {c.pick}</button>
    {(["downloadSize", "downloadDate"] as const).map((key, i) => <label className="section-pricing-check" key={key}>
      <input type="checkbox" checked={p[key] !== "hide"}
        onChange={event => downloads.write({ [key]: event.currentTarget.checked ? "" : "hide" })} /> {i ? c.date : c.size}
    </label>)}
    {downloads.opened && <Suspense fallback={<p className="muted small" role="status">{text("project.loading")}</p>}>
      <DownloadPicker dir={props.dir} initial={names} labels={labels} onClose={downloads.close}
        onApply={(files, own) => downloads.apply({
          downloadSelection: files.length ? JSON.stringify(files) : "",
          downloadLabels: Object.keys(own).length ? JSON.stringify(own) : "",
        })} />
    </Suspense>}
  </div>;
}
