import "./style-scopes.css";
import { useState, type ReactNode } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { ImageField, VideoField } from "./assets";
import { PropertySection } from "./PropertySection";
import { ListMarkerField } from "./ListMarkerField";
import { PrecisionColour } from "./PrecisionColour";
import { colourToken } from "./customColour";
import { setSlideshowHeight } from "./slidesAuthoring";
import { VisibilityField } from "./VisibilityField";
import { MeasurementInput } from "./MeasurementInput";
import type { MeasurementKind, RenderedElement } from "./measurements";
import { getNode, setProp, type DNode, type Doc } from "./doc";
import { authoredInspectorStyle, supportsInspectorStyle } from "./inspectorCapabilities";
import {
  devices,
  inheritedStyle,
  matchesRenderedStyle,
  spacingChoices,
  styleCount,
  styleKey,
  styleSections,
  wholeProps,
  type Device,
  type InspectorView,
  type StyleTab,
  type PreviewDevice,
  type StyleProp,
} from "./styles";

type InspectorStyleView = {
  id: string;
  view: InspectorView;
  onView: (patch: Partial<InspectorView>) => void;
  sectionsBefore?: Partial<Record<StyleTab, ReactNode>>;
  appearanceEnd?: ReactNode;
};

// A selection edits one style map. The device and open sections are
// workspace state; the fields themselves stay keyed to the selected node.
export function StyleEditor(props: {
  doc: Doc; path: string; rendered?: RenderedElement; previewDevice: PreviewDevice;
  stylePreview?: Record<string, string>;
  inspector: InspectorStyleView; onChange: (d: Doc) => void;
}) {
  const { doc, path, inspector } = props;
  const { text } = useText();
  const node = getNode(doc, path);
  if (!node) return null;
  return (
    <StyleFields
      doc={doc}
      values={props.stylePreview ? { ...node.props, ...props.stylePreview } : node.props ?? {}}
      label="Style"
      idPrefix="st"
      whole
      selection={node}
      path={path}
      rendered={props.rendered}
      previewDevice={props.previewDevice}
      inspector={node.type !== "list" ? inspector : {
        ...inspector,
        sectionsBefore: {
          ...inspector.sectionsBefore,
          appearance: (
            <PropertySection title={text("list.marker.title")} icon="list" summary={text("style.allDevices")}
              open={inspector.view.folds.listMarker ?? true}
              onOpen={(open) => inspector.onView({ folds: { listMarker: open } })}>
              <ListMarkerField value={node.props?.marker ?? ""} ordered={node.props?.ordered === "true"}
                color={node.props?.markerColor ?? ""} scale={node.props?.markerScale ?? ""}
                gap={node.props?.markerGap ?? ""} alignment={node.props?.markerAlign ?? ""} colors={doc.tokens.colors}
                onChange={(key, value) => props.onChange(setProp(doc, path, key, value))}
                onCustomColour={hex => {
                  const next = colourToken(doc, hex);
                  if (next && next.slug !== node.props?.markerColor) props.onChange(setProp(next.doc, path, "markerColor", next.slug));
                }} />
            </PropertySection>
          ),
        },
      }}
      onSet={(key, v, next) => props.onChange(node.type === "slideshow" && key.split("@")[0] === "minHeight"
        ? setSlideshowHeight(next ?? doc, path, key, v) : setProp(next ?? doc, path, key, v))}
    />
  );
}

export function StyleFields(props: {
  doc: Doc;
  values: Record<string, string | undefined>;
  label: string;
  idPrefix: string;
  onSet: (key: string, value: string, next?: Doc) => void;
  sections?: string[];
  rendered?: RenderedElement;
  inspector?: InspectorStyleView;
  previewDevice?: PreviewDevice;
  selection?: DNode;
  path?: string;
  whole?: boolean;
}) {
  const { doc, values, idPrefix, inspector } = props;
  const { text, caption, number, locale } = useText();
  const [localDevice, setLocalDevice] = useState<Device>("");
  const [spacingMode, setSpacingMode] = useState<"all" | "axes" | "sides">("all");
  const [localFolds, setLocalFolds] = useState<Record<string, boolean>>({});
  const device = inspector?.view.device ?? localDevice;
  const folds = inspector?.view.folds ?? localFolds;
  const holder = { props: values } as DNode;
  const linkedDivider = !!props.selection?.props?.dividerStyleRef;
  const sections = styleSections
    .filter((s) => !s.pending && (s.label !== "Positioning" || props.selection) && (!props.sections || props.sections.includes(s.label)))
    .map((s) => ({
      ...s,
      // A group chooses its video with its other backgrounds, above these.
      props: s.props.filter((p) => !(p.key === "backgroundVideo" && props.selection?.type === "group") && (!linkedDivider || !["color","borderColor","borderWidth"].includes(p.key)) && (!props.selection || supportsInspectorStyle(props.selection, p.key) || authoredInspectorStyle(props.selection, p.key, device)) &&
        (!wholeProps.includes(p.key) || (props.whole && device === ""))),
    }))
    .filter((s) => s.props.length > 0);
  const position = values[styleKey("position", device)] || inheritedStyle(holder, "position", device) || "static";
  const listId = `${idPrefix}-spacing`;
  const renderSections = (tab?: StyleTab) => {
    const visible = tab ? sections.filter((s) => s.tab === tab) : sections;
    return visible.map((sec) => {
      const n = sec.props.filter((p) => values[styleKey(p.key, device)]).length;
      const open = folds[sec.label] ?? (
        visible.length === 1 || !!inspector && sec.label === "Dimensions" ||
        sec.props.some((p) => devices.some((d) => values[styleKey(p.key, d.id)]))
      );
      return (
        <PropertySection key={sec.label}
          title={sec.message ? text(sec.message) : caption(sec.label)}
          icon={sec.icon}
          summary={n ? text("inspector.overrides", { count: number.format(n) }) : undefined}
          open={open}
          onOpen={(isOpen) => {
            if (inspector) inspector.onView({ folds: { [sec.label]: isOpen } });
            else setLocalFolds((previous) => ({ ...previous, [sec.label]: isOpen }));
          }}>
          {sec.label === "Spacing" && <>
            <div className="spacing-modes" role="group" aria-label={text("style.spacing.mode")}>
              {(["all", "axes", "sides"] as const).map(mode => <button key={mode} type="button"
                aria-pressed={spacingMode === mode} onClick={() => setSpacingMode(mode)}>
                {text(mode === "all" ? "style.spacing.all" : mode === "axes" ? "style.spacing.axes" : "style.spacing.sides")}
              </button>)}
            </div>
            {spacingMode !== "all" && <small className="muted">{text(spacingMode === "axes" ? "style.spacing.axesHint" : "style.spacing.sidesHint")}</small>}
          </>}
          {sec.label === "Positioning" && position !== "static" && <p className="muted small">{text(position === "absolute" ? "style.position.absolute" :
            position === "fixed" ? "style.position.fixed" : position === "sticky" ? "style.position.sticky" : "style.position.normal")}</p>}
          {sec.label === "Visibility" && props.selection ? <VisibilityField values={values} device={device} onChange={changes => {
            let next = doc;
            for (const [key, value] of Object.entries(changes)) next = setProp(next, props.path!, key, value);
            props.onSet("hidden", changes.hidden, next);
          }} /> : sec.props.filter(p => !p.key.startsWith("offset") || position !== "static").filter(p => sec.label !== "Spacing" || spacingMode === "all" && p.kind === "box" ||
            spacingMode === "axes" && /[XY]$/.test(p.key) || spacingMode === "sides" && p.kind === "spacing" && !/[XY]$/.test(p.key)).map((p) => {
            const key = styleKey(p.key, device);
            if (props.selection && !supportsInspectorStyle(props.selection, p.key)) {
              return <div className="field compact" key={key}>
                <span>{caption(p.label)}</span>
                <small className="muted">{text("style.savedOnSelection", { value: values[key] ?? "" })}</small>
                <button id={`${idPrefix}-${key}`} type="button" onClick={() => props.onSet(key, "")}>{text("style.resetSaved")}</button>
              </div>;
            }
            const previewMatches = matchesRenderedStyle(holder, p.key, device, props.previewDevice);
            return (
              <StyleControl
                key={key}
                prop={p}
                section={sec.label}
                doc={doc}
                id={`${idPrefix}-${key}`}
                value={values[key] ?? ""}
                inherited={inheritedStyle(holder, p.key, device)}
                rendered={previewMatches ? props.rendered?.values : undefined}
                spacingList={listId}
                gradient={!!(values[styleKey("gradientFrom", device)] || values.gradientFrom) &&
                  !!(values[styleKey("gradientTo", device)] || values.gradientTo)}
                onChange={(v, next) => props.onSet(key, v, next)}
              />
            );
          })}
        </PropertySection>
      );
    });
  };

  return (
    <section className={`style-editor${inspector ? " inspector-style-editor" : ""}`}
      aria-label={caption(props.label)} hidden={inspector?.view.tab === "content"}>
      {!inspector && <h4 className="section-label">{caption(props.label)}</h4>}
      <div className="device-switch style-scopes" role="group" aria-label={text("style.devices", { style: caption(props.label) })}>
        {devices.map((d) => {
          const n = styleCount(holder, d.id);
          const label = text(d.message);
          const count = number.format(n);
          const description = text(d.id ? "style.scopeOverrides" : "style.scopeBase", { count });
          return (
            <button
              key={d.id}
              type="button"
              data-breakpoint={d.id || "all"}
              aria-pressed={device === d.id}
              onClick={() => inspector ? inspector.onView({ device: d.id }) : setLocalDevice(d.id)}
              aria-label={label}
              aria-description={description}
              title={`${caption(d.label)}. ${description}`}
            >
              <span>{label}</span>
              {n > 0 && <small className="count" aria-hidden="true">{count}</small>}
            </button>
          );
        })}
      </div>
      {device === "tablet" && <p className="muted small">{locale === "fr"
        ? "Ces réglages valent aussi pour l’ordinateur, sauf s’il a les siens."
        : "Desktop follows these settings too, unless it has its own."}</p>}
      <datalist id={listId}>
        {spacingChoices(doc).map((s) => <option key={s} value={s} />)}
      </datalist>
      {inspector ? (["layout", "appearance", "motion"] as const).map((tab) => (
        <div key={tab} className="inspector-pane" id={`${inspector.id}-${tab}`} role="tabpanel"
          aria-labelledby={`${inspector.id}-${tab}-tab`} hidden={inspector.view.tab !== tab}>
          {inspector.sectionsBefore?.[tab]}
          {!sections.some((section) => section.tab === tab) && !inspector.sectionsBefore?.[tab] &&
            <p className="muted small">{text("inspector.noSettings")}</p>}
          {renderSections(tab)}
          {tab === "appearance" && inspector.appearanceEnd}
        </div>
      )) : renderSections()}
    </section>
  );
}

// The stored words are CSS-like ("slide-left"); people read plain labels.
const stopPlaces: Record<string, string> = { gradientFromStop: "0", gradientViaStop: "50", gradientToStop: "100" };
const valueWords: Record<string, [string, string]> = {
  true: ["Yes", "Oui"], false: ["No", "Non"], small: ["Small", "Petite"], medium: ["Medium", "Moyenne"], large: ["Large", "Grande"],
  dots: ["Dots", "Points"], grid: ["Grid", "Grille"], lines: ["Lines", "Lignes"], diagonal: ["Diagonal", "Diagonales"], cross: ["Cross", "Croix"],
  static: ["Static", "Statique"], auto: ["Automatic", "Automatique"], normal: ["Normal", "Normale"],
  dark: ["Dark", "Foncé"], light: ["Light", "Clair"], fade: ["Fade", "Fondu"], rise: ["Rise", "Montée"], zoom: ["Zoom", "Zoom"],
  underline: ["Underlined", "Souligné"],
  linear: ["Straight", "Linéaire"], radial: ["Round", "Radial"],
  natural: ["Natural shape", "Forme d’origine"], "1:1": ["Square (1:1)", "Carré (1:1)"],
  cover: ["Fill and crop", "Remplir et rogner"], contain: ["Show it whole", "Afficher en entier"], fill: ["Stretch", "Étirer"],
  all: ["Every edge", "Tous les bords"],
  wrap: ["Fill each line", "Remplir chaque ligne"], balance: ["Balance the lines", "Équilibrer les lignes"],
  "no-repeat": ["Once", "Une seule fois"], repeat: ["In both directions", "Dans les deux sens"], "repeat-x": ["Across", "En largeur"], "repeat-y": ["Down", "En hauteur"],
  "top bottom": ["Top and bottom", "Haut et bas"],
  "top left": ["Top left", "En haut à gauche"], "top right": ["Top right", "En haut à droite"],
  "bottom left": ["Bottom left", "En bas à gauche"], "bottom right": ["Bottom right", "En bas à droite"],
  "slide-left": ["Slide left", "Glisser vers la gauche"], "slide-right": ["Slide right", "Glisser vers la droite"],
};

// Browsers report "28.7969px" and "rgb(17, 17, 17)"; the panel shows what a
// person would type.
export function readableMeasure(value: string): string {
  const rgb = /^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/.exec(value);
  if (rgb) return rgb[4] === "0" ? "transparent" : rgb[4] ? value :
    "#" + rgb.slice(1, 4).map(part => Number(part).toString(16).padStart(2, "0")).join("");
  return value.replace(/\d+\.\d+px/g, length => `${Math.round(parseFloat(length) * 10) / 10}px`);
}

function StyleControl(props: {
  prop: StyleProp;
  section: string;
  doc: Doc;
  id: string;
  value: string;
  inherited: string;
  rendered?: Record<string, string>;
  gradient?: boolean;
  spacingList: string;
  onChange: (v: string, next?: Doc) => void;
}) {
  const { prop: p, doc, id, value } = props;
  const { text, caption, locale } = useText();
  const word = (v: string) => {
    const label = valueWords[v]?.[locale === "fr" ? 1 : 0] ?? caption(v);
    return label.charAt(0).toLocaleUpperCase(locale) + label.slice(1);
  };
  const def = props.inherited ? text("style.inherited", { value: props.inherited }) : text("style.default");
  const select = (options: { value: string; label: string }[]) => (
    <select id={id} value={value} onChange={(e) => props.onChange(e.target.value)}>
      <option value="">{def}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
  const raw = props.rendered?.[p.key];
  const measured = raw && readableMeasure(raw);
  let typed = false;
  const stepper = (kind: MeasurementKind, place?: string, list?: string) => {
    typed = true;
    let actual = measured;
    if (p.key === "maxWidth" && actual === "none") actual = props.rendered?.boxWidth;
    if (p.key === "maxHeight" && actual === "none") actual = props.rendered?.boxHeight;
    if (p.key === "lineHeight" && actual?.endsWith("px") && props.rendered?.fontSize) {
      const size = parseFloat(props.rendered.fontSize);
      if (size > 0) actual = String(Math.round(parseFloat(actual) / size * 100) / 100);
    }
    if (actual) actual = readableMeasure(actual);
    return (
      <MeasurementInput
        id={id} label={caption(p.label)} kind={kind} value={value} list={list}
        allowNegative={p.key.startsWith("margin") || p.key.startsWith("offset") || p.key === "letterSpacing"}
        fallback={props.inherited || actual} place={props.inherited || (measured === "none" ? word("none") : actual && valueWords[actual] ? word(actual) : actual) || place}
        resolve={(token) => (kind === "box" || p.kind === "spacing" ? doc.tokens.spacing : kind === "fontSize" ? doc.tokens.fontSizes : [])
          ?.find((size) => size.slug === token)?.value ?? token}
        onChange={props.onChange}
      />
    );
  };
  let control;
  switch (p.kind) {
    case "color":
      control = <>
        {select((doc.tokens.colors ?? []).map(c => ({ value: c.slug, label: c.name })))}
        <PrecisionColour label={caption(p.label === "Colour" ? props.section : p.label)} usePalette withAlpha
          value={doc.tokens.colors?.find(c => c.slug === (value || props.inherited ||
            (p.key === "background" ? doc.tokens.base.background : doc.tokens.base.text)))?.value}
          onApply={hex => {
            const next = colourToken(doc, hex);
            if (next && next.slug !== value) props.onChange(next.slug, next.doc);
          }} />
      </>;
      break;
    case "font":
      control = select((doc.tokens.fonts ?? []).map((f) => ({ value: f.slug, label: f.name })));
      break;
    case "enum":
      control = select((p.values ?? []).map((v) => ({ value: v, label: word(v) })));
      break;
    case "image":
      control = <ImageField id={id} value={value} onChange={props.onChange} />;
      break;
    case "video":
      control = <VideoField id={id} value={value} onChange={props.onChange} />;
      break;
    case "percent":
      control = <input id={id} type="number" min="0" max="100" step="1" value={value}
        placeholder={props.inherited || stopPlaces[p.key] || (props.gradient ? "100" : "45")}
        onChange={(e) => props.onChange(e.target.value && String(Math.min(100, Math.max(0, Math.round(Number(e.target.value))))))} />;
      break;
    case "declarations":
      return null; // Scoped CSS is authored in its own dialog, not as a text field.
    case "offset":
      control = stepper("length", text("style.lengthHint"));
      break;
    case "stack":
      control = stepper("integer", "0");
      break;
    case "angle":
      control = stepper("angle", "0");
      break;
    case "turn":
      control = stepper("turn", "180");
      break;
    case "spacing":
      control = stepper("length", text("style.lengthHint"), props.spacingList);
      break;
    case "fontSize":
      control = (
        <>
          {stepper("fontSize", text("style.fontSizeHint"), `${id}-sizes`)}
          <datalist id={`${id}-sizes`}>
            {(doc.tokens.fontSizes ?? []).map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.name} ({s.value})
              </option>
            ))}
          </datalist>
        </>
      );
      break;
    default:
      control = stepper(p.kind, p.kind === "box" ? text("style.boxHint") :
        p.kind === "number" ? "1.5" : text("style.lengthHint"), p.kind === "box" ? props.spacingList : undefined);
  }
  return (
    <div className="field compact">
      <label htmlFor={id}>{caption(p.label)}</label>
      {control}
      {/* A number field already shows the size as its placeholder. */}
      {!value && measured && !measured.startsWith("#") && (!typed || props.inherited) && <small className="muted">{text("style.onCanvas", { value: valueWords[measured] ? word(measured) : measured })}</small>}
    </div>
  );
}
