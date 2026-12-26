import "./style-scopes.css";
import { PaidNote } from "./PaidNote";
import { styleTool, usePaidTools } from "./paidTools";
import { useState, type ReactNode } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { ImageField, VideoField } from "./assets";
import { PropertySection } from "./PropertySection";
import { ListMarkerField } from "./ListMarkerField";
import { PrecisionColour } from "./PrecisionColour";
import { colourToken } from "./customColour";
import { setSlideshowHeight } from "./slidesAuthoring";
import { VisibilityField } from "./VisibilityField";
import { MeasurementInput, type SiteSize } from "./MeasurementInput";
import { SpacingBox } from "./SpacingBox";
import { hasLook, isWide, VisualChoice } from "./VisualChoice";
import { GradientField, gradientKeys } from "./GradientField";
import { FoundIn, useFinding } from "./InspectorFind";
import { ValueOrigin } from "./ValueOrigin";
import { Icon } from "./icons";
import type { MeasurementKind, RenderedElement } from "./measurements";
import { getNode, setProp, type DNode, type Doc } from "./doc";
import { authoredInspectorStyle, supportsInspectorStyle } from "./inspectorCapabilities";
import {
  devices,
  inheritedStyle,
  matchesRenderedStyle,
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
      write={(next, key, v) => node.type === "slideshow" && key.split("@")[0] === "minHeight"
        ? setSlideshowHeight(next, path, key, v) : setProp(next, path, key, v)}
      onChange={props.onChange}
    />
  );
}

export function StyleFields(props: {
  doc: Doc;
  values: Record<string, string | undefined>;
  label: string;
  idPrefix: string;
  /** Stores one setting; every edit here is one or more of these. */
  write: (doc: Doc, key: string, value: string) => Doc;
  onChange: (doc: Doc) => void;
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
  const [localFolds, setLocalFolds] = useState<Record<string, boolean>>({});
  const device = inspector?.view.device ?? localDevice;
  const folds = inspector?.view.folds ?? localFolds;
  const finding = useFinding();
  const tools = usePaidTools();
  const holder = { props: values } as DNode;
  const setOne = (key: string, value: string, next = doc) => props.onChange(props.write(next, key, value));
  const setMany = (changes: Record<string, string>) => {
    const edited = Object.entries(changes).filter(([key, value]) => (values[key] ?? "") !== value);
    if (edited.length) props.onChange(edited.reduce((next, [key, value]) => props.write(next, key, value), doc));
  };
  const linkedDivider = !!props.selection?.props?.dividerStyleRef;
  // A group chooses its picture above these sections, once, and settings for a
  // picture wait until there is one.
  const picked = props.selection?.type === "group" && device === "";
  const pictureless = !!props.selection && !devices.some((d) => values[styleKey("backgroundImage", d.id)]);
  const sections = styleSections
    .filter((s) => !s.pending && (s.label !== "Positioning" || props.selection) && (!props.sections || props.sections.includes(s.label)))
    .map((s) => ({
      ...s,
      // A group chooses its video with its other backgrounds, above these.
      props: s.props.filter((p) => !(picked && p.key === "backgroundImage") &&
        !(pictureless && pictureProps.includes(p.key) && !values[styleKey(p.key, device)]) && !(p.key === "backgroundVideo" && props.selection?.type === "group") && (!linkedDivider || !["color","borderColor","borderWidth"].includes(p.key)) && (!props.selection || supportsInspectorStyle(props.selection, p.key) || authoredInspectorStyle(props.selection, p.key, device)) &&
        (!wholeProps.includes(p.key) || (props.whole && device === ""))),
    }))
    // Settings of paid tools that nobody may see leave nothing but what is set.
    .filter((s) => s.props.some((p) => tools.state !== "hidden" || !styleTool(p.key) || devices.some((d) => values[styleKey(p.key, d.id)])));
  const position = values[styleKey("position", device)] || inheritedStyle(holder, "position", device) || "static";
  const renderSections = (tab?: StyleTab) => {
    const visible = tab ? sections.filter((s) => s.tab === tab) : sections;
    return visible.map((sec) => {
      const n = sec.props.filter((p) => values[styleKey(p.key, device)]).length;
      const open = folds[sec.label] ?? (
        visible.length === 1 || !!inspector && sec.label === "Dimensions" ||
        sec.props.some((p) => devices.some((d) => values[styleKey(p.key, d.id)]))
      );
      // What a paid tool set stays as it is, and can be reset with the section.
      const locked = tools.state === "open" ? [] : [...new Set(sec.props.flatMap((p) => styleTool(p.key) ?? []))];
      const fields = locked.length ? sec.props.filter((p) => !styleTool(p.key)) : sec.props;
      const placed = position !== "static" && !locked.includes("position");
      // A saved value on an element that no longer takes one keeps its own row.
      const hasGradient = gradientKeys.every((key) => fields.some((p) => p.key === key) && (!props.selection || supportsInspectorStyle(props.selection, key)));
      return (
        <PropertySection key={sec.label}
          title={sec.message ? text(sec.message) : caption(sec.label)}
          icon={sec.icon}
          gist={sec.props.flatMap((p) => {
            const value = values[styleKey(p.key, device)];
            return value && !["image", "video", "declarations"].includes(p.kind) ? [siteName(doc, p, value) ?? wordFor(value, locale, caption)] : [];
          }).slice(0, 3).join(", ")}
          summary={n ? text("inspector.overrides", { count: number.format(n) }) : undefined}
          open={open}
          onOpen={(isOpen) => {
            if (inspector) inspector.onView({ folds: { [sec.label]: isOpen } });
            else setLocalFolds((previous) => ({ ...previous, [sec.label]: isOpen }));
          }}>
          {n > 0 && inspector && <button type="button" className="property-section-reset" title={text("style.resetSection")}
            aria-label={`${text("style.resetSection")}: ${sec.message ? text(sec.message) : caption(sec.label)}`}
            onClick={(event) => {
              // The button leaves with the last change: keep the section open and the keyboard in it.
              event.currentTarget.closest("details")?.querySelector("summary")?.focus();
              inspector.onView({ folds: { [sec.label]: true } });
              setMany(Object.fromEntries(sec.props.map((p) => [styleKey(p.key, device), ""])));
            }}><Icon name="undo" size={14} /></button>}
          {sec.label === "Spacing" && <SpacingBox idPrefix={idPrefix} values={values} device={device} sizes={doc.tokens.spacing ?? []}
            boxes={(["margin", "padding"] as const).filter((box) => sec.props.some((p) => p.key === box))}
            rendered={props.rendered && matchesRenderedStyle(holder, "padding", device, props.previewDevice) ? props.rendered.values : undefined}
            onChange={setMany} />}
          {sec.label === "Positioning" && placed && <p className="muted small">{text(position === "absolute" ? "style.position.absolute" :
            position === "fixed" ? "style.position.fixed" : position === "sticky" ? "style.position.sticky" : "style.position.normal")}</p>}
          {sec.label === "Visibility" && props.selection ? <VisibilityField values={values} device={device} onChange={setMany} /> :
            fields.filter(p => sec.label !== "Spacing" && (!p.key.startsWith("offset") || placed)).map((p) => {
            // The parts of a gradient are edited together, where its shape stands.
            if (gradientKeys.includes(p.key) && p.key !== "gradientType" && hasGradient) return null;
            if (p.key === "gradientType" && hasGradient) return <GradientField key="gradient" idPrefix={idPrefix} device={device} values={values}
              colours={doc.tokens.colors ?? []} base={doc.tokens.base} control={(prop) => styleControl(sec.props.find((item) => item.key === prop)!)} onChange={setMany} />;
            return styleControl(p);
          })}
          {locked.map((tool) => <PaidNote key={tool} tool={tool}>{tool === "gradients" ? `${caption("Gradient")}, ${caption("Texture")}` :
            tool === "moving-backgrounds" ? `${caption("Fixed")}, ${caption("Video")}` : undefined}</PaidNote>)}
        </PropertySection>
      );
      function styleControl(p: StyleProp) {
            const key = styleKey(p.key, device);
            if (props.selection && !supportsInspectorStyle(props.selection, p.key)) {
              return <div className="field compact" key={key}>
                <span>{caption(p.label)}</span>
                <small className="muted">{text("style.savedOnSelection", { value: values[key] ?? "" })}</small>
                <button id={`${idPrefix}-${key}`} type="button" onClick={() => setOne(key, "")}>{text("style.resetSaved")}</button>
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
                gradient={!!(values[styleKey("gradientFrom", device)] || values.gradientFrom) &&
                  !!(values[styleKey("gradientTo", device)] || values.gradientTo)}
                onChange={(v, next) => setOne(key, v, next)}
                origin={inspector && <ValueOrigin label={caption(p.label)} prop={p.key} device={device} values={values}
                  name={(value) => siteName(doc, p, value) ?? wordFor(value, locale, caption)} onReset={(reset) => setOne(reset, "")} />}
              />
            );
      }
    });
  };

  return (
    <section className={`style-editor${inspector ? " inspector-style-editor" : ""}`}
      aria-label={caption(props.label)} hidden={inspector?.view.tab === "content" && !finding}>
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
      {inspector ? (["layout", "appearance", "motion"] as const).map((tab) => (
        <div key={tab} className="inspector-pane" id={`${inspector.id}-${tab}`} role="tabpanel"
          aria-labelledby={`${inspector.id}-${tab}-tab`} hidden={inspector.view.tab !== tab && !finding}>
          <FoundIn>{text(`inspector.${tab}Tab`)}</FoundIn>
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
  transparent: ["None", "Aucune"],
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
  always: ["Always", "Toujours"], scrolled: ["After scrolling down", "Après un défilement vers le bas"],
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

function wordFor(value: string, locale: "en" | "fr", caption: (value: string) => string) {
  const label = valueWords[value]?.[locale === "fr" ? 1 : 0] ?? caption(value);
  return label.charAt(0).toLocaleUpperCase(locale) + label.slice(1);
}

/** The canvas names the site's own fonts by their job, not as people know them. */
function fontInUse(doc: Doc, family: string): string {
  const first = family.split(",")[0].replace(/["']/g, "").trim();
  const slug = first === "Studiora heading" ? doc.tokens.base.headingFont || doc.tokens.base.font : first === "Studiora body" ? doc.tokens.base.font : "";
  return doc.tokens.fonts?.find((font) => font.slug === slug)?.name ?? first;
}

/** The name a person gave to a colour, a font or a size of the site. */
function siteName(doc: Doc, prop: StyleProp, value: string): string | undefined {
  if (prop.kind === "color") return doc.tokens.colors?.find((item) => item.slug === value)?.name;
  if (prop.kind === "font") return doc.tokens.fonts?.find((item) => item.slug === value)?.name;
  if (prop.kind === "fontSize") return doc.tokens.fontSizes?.find((item) => item.slug === value)?.name ?? value;
  return prop.kind === "enum" ? undefined : value;
}

const pictureProps = ["backgroundSize", "backgroundWidth", "backgroundRepeat", "backgroundPosition", "backgroundInset", "backgroundAttachment"];

// Short settings that belong together share a line.
const halfWidth = new Set(["boxWidth", "boxHeight", "minWidth", "maxWidth", "minHeight", "maxHeight", "fontSize", "maxFontSize", "fontWeight", "lineHeight", "letterSpacing",
  "borderWidth", "borderStyle", "offsetTop", "offsetRight", "offsetBottom", "offsetLeft"]);

function StyleControl(props: {
  prop: StyleProp;
  section: string;
  doc: Doc;
  id: string;
  value: string;
  inherited: string;
  rendered?: Record<string, string>;
  gradient?: boolean;
  origin?: ReactNode;
  onChange: (v: string, next?: Doc) => void;
}) {
  const { prop: p, doc, id, value } = props;
  const { text, caption, locale } = useText();
  const word = (v: string) => wordFor(v, locale, caption);
  const raw = props.rendered?.[p.key];
  const measured = raw && readableMeasure(raw);
  // The default says what it gives, so nothing has to be written below it.
  const shown = props.inherited ? siteName(doc, p, props.inherited) ?? word(props.inherited) : measured && (p.kind === "font" ? fontInUse(doc, measured) : word(measured));
  const def = props.inherited ? text("style.inherited", { value: shown! }) : shown ? text("style.defaultIs", { value: shown }) : text("style.default");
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
  let typed = false;
  const stepper = (kind: MeasurementKind, place?: string, sizes?: readonly SiteSize[]) => {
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
        id={id} label={caption(p.label)} kind={kind} value={value} sizes={sizes}
        allowNegative={p.key.startsWith("margin") || p.key.startsWith("offset") || p.key === "letterSpacing"}
        fallback={props.inherited || actual} place={props.inherited || (measured === "none" ? word("none") : actual && valueWords[actual] ? word(actual) : actual) || place}
        onChange={props.onChange}
      />
    );
  };
  let control;
  switch (p.kind) {
    case "color":
      control = <PrecisionColour label={caption(p.label === "Colour" ? props.section : p.label)} usePalette withAlpha
        value={doc.tokens.colors?.find(c => c.slug === (value || props.inherited))?.value ?? (measured?.startsWith("#") ? measured : undefined)}
        palette={{ id, slug: value, colours: doc.tokens.colors ?? [], onPick: (slug) => { if (slug !== value) props.onChange(slug); },
          bare: !value && !props.inherited && measured === "transparent",
          standard: props.inherited ? text("style.inherited", { value: siteName(doc, p, props.inherited) ?? props.inherited })
            : measured === "transparent" ? word("transparent") : text("style.default") }}
        onApply={hex => {
          const next = colourToken(doc, hex);
          if (next && next.slug !== value) props.onChange(next.slug, next.doc);
        }} />;
      break;
    case "font":
      control = select((doc.tokens.fonts ?? []).map((f) => ({ value: f.slug, label: f.name })));
      break;
    case "enum":
      if (hasLook(p.key)) {
        control = <VisualChoice id={id} prop={p.key} label={caption(p.label)} value={value} actual={props.inherited || (measured === "start" ? "left" : measured === "50% 50%" ? "center" : measured)}
          values={p.values ?? []} name={word} onChange={(next) => props.onChange(next)} />;
        break;
      }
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
    case "fontSize":
      control = stepper("fontSize", text("style.fontSizeHint"), doc.tokens.fontSizes ?? undefined);
      break;
    case "spacing":
      return null; // Edges are edited on the box itself.
    default:
      control = stepper(p.kind, p.kind === "box" ? text("style.boxHint") :
        p.kind === "number" ? "1.5" : text("style.lengthHint"), p.kind === "box" ? doc.tokens.spacing ?? undefined : undefined);
  }
  return (
    <div className="field compact property-row" data-half={halfWidth.has(p.key) || undefined} data-wide={isWide(p.key) || undefined}>
      <label htmlFor={id}>{caption(p.label)}</label>
      {props.origin}
      {control}
      {/* A number field already shows the size as its placeholder. */}
      {!value && measured && !measured.startsWith("#") && measured !== "transparent" && !hasLook(p.key) && !["font", "enum"].includes(p.kind) && (!typed || props.inherited) && <small className="muted">{text("style.onCanvas", { value: valueWords[measured] ? word(measured) : measured })}</small>}
    </div>
  );
}
