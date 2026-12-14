import type { Doc, DNode } from "./doc";
import { ready } from "./ready";

// Style properties (schema batch S1), mirroring design.StyleProps in
// internal/domain/design/style.go. Every node accepts them; "<prop>@tablet"
// and "<prop>@desktop" override the base value from 600px and 1024px up.

export type StyleKind = "color" | "image" | "video" | "enum" | "box" | "length" | "fontSize" | "font" | "number" | "angle";
export type StyleProp = { key: string; label: string; kind: StyleKind; values?: string[] };

export const devices = [
  { id: "", label: "All sizes" },
  { id: "tablet", label: "Tablet and up (600px)" },
  { id: "desktop", label: "Desktop (1024px)" },
] as const;
export type Device = (typeof devices)[number]["id"];

// A section with pending set is in the schema but not offered yet: the
// targets do not compile it (ready.ts).
export const styleSections: { label: string; props: StyleProp[]; pending?: boolean }[] = [
  {
    label: "Dimensions",
    props: [
      { key: "boxWidth", label: "Width", kind: "length" },
      { key: "boxHeight", label: "Height", kind: "length" },
      { key: "minWidth", label: "Min width", kind: "length" },
      { key: "maxWidth", label: "Max width", kind: "length" },
      { key: "minHeight", label: "Min height", kind: "length" },
      { key: "maxHeight", label: "Max height", kind: "length" },
    ],
  },
  {
    label: "Background",
    props: [
      { key: "background", label: "Colour", kind: "color" },
      { key: "backgroundImage", label: "Image", kind: "image" },
      { key: "backgroundSize", label: "Image size", kind: "enum", values: ["cover", "contain", "auto"] },
      { key: "backgroundPosition", label: "Image position", kind: "enum", values: ["center", "top", "bottom", "left", "right"] },
    ],
  },
  {
    label: "Text",
    props: [
      { key: "color", label: "Colour", kind: "color" },
      { key: "fontFamily", label: "Font", kind: "font" },
      { key: "fontSize", label: "Size", kind: "fontSize" },
      {
        key: "fontWeight",
        label: "Weight",
        kind: "enum",
        values: ["100", "200", "300", "400", "500", "600", "700", "800", "900"],
      },
      { key: "lineHeight", label: "Line height", kind: "number" },
      { key: "letterSpacing", label: "Letter spacing", kind: "length" },
      { key: "textTransform", label: "Case", kind: "enum", values: ["none", "uppercase", "lowercase", "capitalize"] },
      { key: "textAlign", label: "Alignment", kind: "enum", values: ["left", "center", "right"] },
    ],
  },
  {
    label: "Spacing",
    props: [
      { key: "padding", label: "Padding", kind: "box" },
      { key: "margin", label: "Margin", kind: "box" },
    ],
  },
  {
    label: "Border",
    props: [
      { key: "borderWidth", label: "Width", kind: "length" },
      { key: "borderStyle", label: "Style", kind: "enum", values: ["none", "solid", "dashed", "dotted"] },
      { key: "borderColor", label: "Colour", kind: "color" },
      { key: "borderRadius", label: "Corners", kind: "box" },
    ],
  },
  {
    label: "Visibility and shadow",
    props: [
      { key: "shadow", label: "Shadow", kind: "enum", values: ["none", "small", "medium", "large"] },
      { key: "hidden", label: "Hidden", kind: "enum", values: ["true", "false"] },
    ],
  },
  {
    // S5 (R16): the atlas's Effects, Texture, Fixed/Scroll and Video.
    label: "Gradient and texture",
    pending: !ready.regionDepth,
    props: [
      { key: "gradientFrom", label: "Gradient from", kind: "color" },
      { key: "gradientTo", label: "Gradient to", kind: "color" },
      {
        key: "gradientAngle",
        label: "Gradient angle",
        kind: "enum",
        values: ["0", "45", "90", "135", "180", "225", "270", "315"],
      },
      { key: "texture", label: "Texture", kind: "enum", values: ["dots", "grid", "lines", "diagonal", "cross"] },
      { key: "textureTone", label: "Texture tone", kind: "enum", values: ["dark", "light"] },
      { key: "backgroundAttachment", label: "Image scrolls", kind: "enum", values: ["scroll", "fixed"] },
      { key: "backgroundVideo", label: "Background video", kind: "video" },
    ],
  },
  {
    // S6b (R18): the atlas's Angle and Entrance effects. An animation
    // plays once as the page opens, never with reduced motion.
    label: "Motion",
    pending: !ready.s6b,
    props: [
      { key: "rotate", label: "Rotate (degrees)", kind: "angle" },
      { key: "animation", label: "Entrance", kind: "enum", values: ["fade", "rise", "zoom", "slide-left", "slide-right"] },
      { key: "animationDelay", label: "Entrance delay (ms)", kind: "enum", values: ["0", "150", "300", "600", "1000"] },
    ],
  },
];

export const styleProps: StyleProp[] = styleSections.flatMap((s) => s.props);

// wholeProps cannot differ per device and apply only to containers and the
// page body (design.WholeProps): targets add markup for them, not CSS.
export const wholeProps = ["backgroundVideo"];

// styleKey is the prop name for a style property on a device.
export const styleKey = (key: string, device: Device) => (device ? `${key}@${device}` : key);

// effectiveStyle is the value that applies on a device when it has none
// of its own: desktop inherits tablet, which inherits the base value.
export function inheritedStyle(node: DNode, key: string, device: Device): string {
  const p = node.props ?? {};
  if (device === "desktop") return p[`${key}@tablet`] ?? p[key] ?? "";
  if (device === "tablet") return p[key] ?? "";
  return "";
}

// styledProps counts the style values a node sets, per device.
export function styleCount(node: DNode, device: Device): number {
  const p = node.props ?? {};
  return styleProps.filter((s) => (p[styleKey(s.key, device)] ?? "") !== "").length;
}

// spacingChoices lists what box values may name besides lengths.
export const spacingChoices = (doc: Doc) => (doc.tokens.spacing ?? []).map((s) => s.slug);
