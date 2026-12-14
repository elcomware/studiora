import { useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { ImageField, VideoField } from "./assets";
import { MeasurementInput } from "./MeasurementInput";
import type { MeasurementKind, RenderedElement } from "./measurements";
import { getNode, setProp, spec, type DNode, type Doc } from "./doc";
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
  type PreviewDevice,
  type StyleProp,
} from "./styles";

// StyleEditor (Format › Box styles, R3): the style properties of the
// selected element, for all sizes or a specific device scope.
export function StyleEditor(props: { doc: Doc; path: string; rendered?: RenderedElement; previewDevice: PreviewDevice; onChange: (d: Doc) => void }) {
  const { doc, path } = props;
  const node = getNode(doc, path);
  if (!node) return null;
  return (
    <StyleFields
      doc={doc}
      values={node.props ?? {}}
      label="Style"
      idPrefix="st"
      whole={!!spec(node.type)?.container}
      rendered={props.rendered}
      previewDevice={props.previewDevice}
      // These content properties are emitted inline by a target; showing an
      // Appearance field that the browser would ignore is misleading.
      omit={node.type === "spacer" ? ["boxHeight"] :
        node.type === "image" && node.props?.width ? ["boxWidth"] : undefined}
      openDimensions
      onSet={(key, v) => props.onChange(setProp(doc, path, key, v))}
    />
  );
}

// StyleFields edits a map of style properties with device overrides: a
// node's props, tokens.body or one tokens.elements entry. sections limits
// the sections shown (by label); all by default.
export function StyleFields(props: {
  doc: Doc;
  values: Record<string, string | undefined>;
  label: string;
  idPrefix: string;
  onSet: (key: string, value: string) => void;
  sections?: string[];
  rendered?: RenderedElement;
  openDimensions?: boolean;
  previewDevice?: PreviewDevice;
  omit?: string[];
  // whole: offer wholeProps (a container or the page body), on All only.
  whole?: boolean;
}) {
  const { doc, values, idPrefix } = props;
  const { text, caption, number } = useText();
  const [device, setDevice] = useState<Device>("");
  const holder = { props: values } as DNode;
  const sections = styleSections.filter((s) => !s.pending && (!props.sections || props.sections.includes(s.label)));
  // Sections the user opened stay open across device switches; at first,
  // the ones with values are open (all of them when only one is shown).
  const [open, setOpen] = useState<Set<string>>(
    () =>
      new Set(
        sections
          .filter((sec) => sections.length === 1 || (props.openDimensions && sec.label === "Dimensions") ||
            sec.props.some((p) => devices.some((d) => values[styleKey(p.key, d.id)])))
          .map((s) => s.label),
      ),
  );
  const listId = `${idPrefix}-spacing`;
  return (
    <section className="style-editor" aria-label={caption(props.label)}>
      <h4 className="section-label">{caption(props.label)}</h4>
      <div className="device-switch" role="group" aria-label={text("style.devices", { style: caption(props.label) })}>
        {devices.map((d) => {
          const n = styleCount(holder, d.id);
          return (
            <button
              key={d.id}
              data-breakpoint={d.id || "all"}
              aria-pressed={device === d.id}
              onClick={() => setDevice(d.id)}
              title={caption(d.label)}
            >
              {text(d.message)}
              {n > 0 && <small className="count"> {number.format(n)}</small>}
            </button>
          );
        })}
      </div>
      <datalist id={listId}>
        {spacingChoices(doc).map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      {sections.map((sec) => (
        <details
          key={sec.label}
          open={open.has(sec.label)}
          onToggle={(e) => {
            const isOpen = (e.currentTarget as HTMLDetailsElement).open;
            setOpen((o) => {
              const n = new Set(o);
              if (isOpen) n.add(sec.label);
              else n.delete(sec.label);
              return n;
            });
          }}
        >
          <summary>{caption(sec.label)}</summary>
          {sec.props
            .filter((p) => !props.omit?.includes(p.key) && (!wholeProps.includes(p.key) || (props.whole && device === "")))
            .map((p) => {
              const key = styleKey(p.key, device);
              const previewMatches = matchesRenderedStyle(holder, p.key, device, props.previewDevice);
              return (
                <StyleControl
                  key={key}
                  prop={p}
                  doc={doc}
                  id={`${idPrefix}-${key}`}
                  value={values[key] ?? ""}
                  inherited={inheritedStyle(holder, p.key, device)}
                  rendered={previewMatches ? props.rendered?.values : undefined}
                  spacingList={listId}
                  gradient={!!(values[styleKey("gradientFrom", device)] || values.gradientFrom) &&
                    !!(values[styleKey("gradientTo", device)] || values.gradientTo)}
                  onChange={(v) => props.onSet(key, v)}
                />
              );
            })}
        </details>
      ))}
    </section>
  );
}

function StyleControl(props: {
  prop: StyleProp;
  doc: Doc;
  id: string;
  value: string;
  inherited: string;
  rendered?: Record<string, string>;
  gradient?: boolean;
  spacingList: string;
  onChange: (v: string) => void;
}) {
  const { prop: p, doc, id, value } = props;
  const { text, caption } = useText();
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
  const stepper = (kind: MeasurementKind, place?: string, list?: string) => {
    let actual = props.rendered?.[p.key];
    if (p.key === "maxWidth" && actual === "none") actual = props.rendered?.boxWidth;
    if (p.key === "maxHeight" && actual === "none") actual = props.rendered?.boxHeight;
    if (p.key === "lineHeight" && actual?.endsWith("px") && props.rendered?.fontSize) {
      const size = parseFloat(props.rendered.fontSize);
      if (size > 0) actual = String(Math.round(parseFloat(actual) / size * 100) / 100);
    }
    return (
      <MeasurementInput
        id={id} label={caption(p.label)} kind={kind} value={value} list={list}
        allowNegative={p.key === "margin" || p.key === "letterSpacing"}
        fallback={props.inherited || actual} place={props.inherited || actual || place}
        resolve={(token) => (kind === "box" ? doc.tokens.spacing : kind === "fontSize" ? doc.tokens.fontSizes : [])
          ?.find((size) => size.slug === token)?.value ?? token}
        onChange={props.onChange}
      />
    );
  };
  let control;
  switch (p.kind) {
    case "color":
      control = select((doc.tokens.colors ?? []).map((c) => ({ value: c.slug, label: c.name })));
      break;
    case "font":
      control = select((doc.tokens.fonts ?? []).map((f) => ({ value: f.slug, label: f.name })));
      break;
    case "enum":
      control = select((p.values ?? []).map((v) => ({ value: v, label: caption(v) })));
      break;
    case "image":
      control = <ImageField id={id} value={value} onChange={props.onChange} />;
      break;
    case "video":
      control = <VideoField id={id} value={value} onChange={props.onChange} />;
      break;
    case "percent":
      control = <input id={id} type="number" min="0" max="100" step="1" value={value}
        placeholder={props.inherited || (props.gradient ? "100" : "45")}
        onChange={(e) => props.onChange(e.target.value)} />;
      break;
    case "angle":
      control = stepper("angle", "0");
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
    </div>
  );
}
