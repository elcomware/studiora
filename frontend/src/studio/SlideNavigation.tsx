import { useText } from "../i18n/InterfaceLanguage";
import { getNode, updateNode, type Doc, type DNode } from "./doc";

const fields = [
  { key: "arrowPlacement", labels: ["Arrow position", "Position des flèches"], options: [
    ["", "Opposite sides · middle", "Côtés opposés · milieu"],
    ["edge-top", "Opposite sides · top", "Côtés opposés · haut"],
    ["edge-bottom", "Opposite sides · bottom", "Côtés opposés · bas"],
    ["top-start", "Top · start", "Haut · début"], ["top-center", "Top · centre", "Haut · centre"],
    ["top-end", "Top · end", "Haut · fin"], ["bottom-start", "Bottom · start", "Bas · début"],
    ["bottom-center", "Bottom · centre", "Bas · centre"], ["bottom-end", "Bottom · end", "Bas · fin"],
  ] },
  { key: "arrowAppearance", legacy: "arrows", labels: ["Arrow style", "Style des flèches"], options: [
    ["", "Rounded chevrons", "Chevrons arrondis"], ["arrow", "Rounded arrows", "Flèches arrondies"],
    ["plain", "Square chevrons", "Chevrons carrés"], ["none", "None", "Aucune"],
  ] },
  { key: "indicatorStyle", legacy: "dots", labels: ["Slide indicators", "Indicateurs de diapositive"], options: [
    ["", "Dots", "Points"], ["dashes", "Dashes", "Tirets"], ["lines", "Lines", "Lignes"],
    ["numbers", "Numbers", "Numéros"], ["none", "None", "Aucun"],
  ] },
] as const;

export default function SlideNavigation({ node, path, latest, onChange }: {
  node: DNode;
  path: string;
  latest: () => Doc | null;
  onChange: (next: Doc) => void;
}) {
  const { locale } = useText();
  return <>{fields.map(field => {
    const id = `f-${field.key}`;
    const legacy = "legacy" in field ? field.legacy : undefined;
    const value = legacy && node.props?.[legacy] === "hide" ? "none" : node.props?.[field.key] ?? "";
    return <label className="field compact" key={id} htmlFor={id}>
      {field.labels[locale === "fr" ? 1 : 0]}
      <select id={id} value={value} onChange={event => {
        const next = event.currentTarget.value;
        const doc = latest();
        if (!doc || getNode(doc, path) !== node || !field.options.some(option => option[0] === next)) return;
        onChange(updateNode(doc, path, current => {
          const props = { ...current.props };
          if (legacy) delete props[legacy];
          if (next) props[field.key] = next;
          else delete props[field.key];
          return { ...current, props };
        }));
      }}>{field.options.map(([code, en, fr]) =>
        <option key={code} value={code}>{locale === "fr" ? fr : en}</option>)}</select>
    </label>;
  })}</>;
}
