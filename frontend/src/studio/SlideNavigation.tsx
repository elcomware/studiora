import { useText } from "../i18n/InterfaceLanguage";
import { colourToken } from "./customColour";
import { getNode, setProp, updateNode, type Doc, type DNode } from "./doc";
import { PrecisionColour } from "./PrecisionColour";

const fields = [
  { key: "arrowPlacement", labels: ["Arrow position", "Position des flèches"], options: [
    ["", "Opposite sides · middle", "Côtés opposés · milieu"],
    ["edge-top", "Opposite sides · top", "Côtés opposés · haut"],
    ["edge-bottom", "Opposite sides · bottom", "Côtés opposés · bas"],
    ["top-start", "Top · start", "Haut · début"], ["top-center", "Top · centre", "Haut · centre"],
    ["top-end", "Top · end", "Haut · fin"], ["bottom-start", "Bottom · start", "Bas · début"],
    ["bottom-center", "Bottom · centre", "Bas · centre"], ["bottom-end", "Bottom · end", "Bas · fin"],
    ["above-start", "Above the slides · start", "Au-dessus des diapositives · début"], ["above-center", "Above the slides · centre", "Au-dessus des diapositives · centre"],
    ["above-end", "Above the slides · end", "Au-dessus des diapositives · fin"],
  ] },
  { key: "arrowAppearance", legacy: "arrows", labels: ["Arrow style", "Style des flèches"], options: [
    ["", "Rounded chevrons", "Chevrons arrondis"], ["arrow", "Rounded arrows", "Flèches arrondies"],
    ["plain", "Square chevrons", "Chevrons carrés"], ["words", "Words: Previous, Next", "Mots : Précédent, Suivant"], ["none", "None", "Aucune"],
  ] },
  { key: "arrowBackground", labels: ["Arrow background", "Fond des flèches"], options: [
    ["", "Filled", "Plein"], ["none", "See-through", "Transparent"],
  ] },
  { key: "indicatorStyle", legacy: "dots", labels: ["Slide indicators", "Indicateurs de diapositive"], options: [
    ["", "Dots", "Points"], ["dashes", "Dashes", "Tirets"], ["lines", "Lines", "Lignes"],
    ["numbers", "Numbers", "Numéros"],
    ["fraction", "Counter, like 1 / 4", "Compteur, comme 1 / 4"], ["none", "None", "Aucun"],
  ] },
  { key: "indicatorPlacement", labels: ["Indicator position", "Position des indicateurs"], options: [
    ["", "Bottom · centre", "Bas · centre"], ["bottom-start", "Bottom · start", "Bas · début"], ["bottom-end", "Bottom · end", "Bas · fin"],
    ["top-start", "Top · start", "Haut · début"], ["top-center", "Top · centre", "Haut · centre"], ["top-end", "Top · end", "Haut · fin"],
    ["below", "Under the slides", "Sous les diapositives"],
  ] },
  { key: "navigationTone", labels: ["Navigation colours", "Couleurs de navigation"], options: [
    ["", "Dark", "Foncées"], ["light", "Light", "Claires"],
  ] },
  { key: "loop", labels: ["After the last slide", "Après la dernière diapositive"], options: [
    ["", "Start again", "Recommencer"], ["false", "Stop at the ends", "S’arrêter aux extrémités"],
  ] },
] as const;

export default function SlideNavigation({ node, path, latest, onChange }: {
  node: DNode;
  path: string;
  latest: () => Doc | null;
  onChange: (next: Doc) => void;
}) {
  const { locale, text } = useText();
  const colorLabel = locale === "fr" ? "Couleur des flèches" : "Arrow colour";
  const colors = latest()?.tokens.colors ?? [], color = node.props?.arrowColor ?? "";
  const setColor = (doc: Doc | null | undefined, slug: string) => {
    if (doc && slug !== color && getNode(doc, path) === node) onChange(setProp(doc, path, "arrowColor", slug));
  };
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
  })}
    <div className="field compact">
      <label htmlFor="f-arrowColor">{colorLabel}</label>
      <select id="f-arrowColor" value={color} onChange={event => setColor(latest(), event.currentTarget.value)}>
        <option value="">{text("style.default")}</option>
        {colors.map(item => <option key={item.slug} value={item.slug}>{item.name}</option>)}
      </select>
      <PrecisionColour label={colorLabel} usePalette withAlpha value={colors.find(item => item.slug === color)?.value}
        onApply={hex => {
          const doc = latest(), next = doc && colourToken(doc, hex);
          setColor(next?.doc, next?.slug ?? "");
        }} />
    </div>
  </>;
}
