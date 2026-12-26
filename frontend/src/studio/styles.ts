import type { Message } from "../i18n/messages";
import type { IconName } from "./icons";
import type { DNode } from "./doc";
import { ready } from "./ready";
import { inheritedSpacing, spacingFacets, spacingOverrides } from "./spacingModel";

// Style properties (schema batch S1), mirroring design.StyleProps in
// internal/domain/design/style.go. Every node accepts them; "<prop>@tablet"
// and "<prop>@desktop" override the base value from 600px and 1024px up.
// "<prop>@mobile" applies only below 600px.

export type StyleKind = "color" | "image" | "video" | "enum" | "box" | "length" | "fontSize" | "font" | "number" | "angle" | "turn" | "percent" | "spacing" | "offset" | "stack" | "declarations";
export type StyleProp = { key: string; label: string; kind: StyleKind; values?: string[] };

const spacingLabels = {
  X: "horizontal", Y: "vertical", Top: "top", Right: "right", Bottom: "bottom", Left: "left",
} as const;
const directedSpacing: StyleProp[] = (["padding", "margin"] as const).flatMap(box => spacingFacets.map(facet => ({
  key: box + facet, label: `${box === "padding" ? "Padding" : "Margin"} ${spacingLabels[facet]}`, kind: "spacing",
})));

export const devices = [
  { id: "", label: "All sizes", message: "style.allDevices" },
  { id: "mobile", label: "Mobile only (under 600px)", message: "studio.device.mobile" },
  { id: "tablet", label: "Tablet and up (600px)", message: "studio.device.tablet" },
  { id: "desktop", label: "Desktop (1024px)", message: "studio.device.desktop" },
] as const;
export type Device = (typeof devices)[number]["id"];
export type PreviewDevice = Exclude<Device, "">;
export const inspectorTabs = ["content", "layout", "appearance", "motion"] as const;
export type InspectorTab = (typeof inspectorTabs)[number];
export type StyleTab = Exclude<InspectorTab, "content">;
export type InspectorView = { tab: InspectorTab; device: Device; folds: Record<string, boolean>; find?: string; changedOnly?: boolean };

export function previewStyleDevice(width: number): PreviewDevice {
  return width >= 1024 ? "desktop" : width >= 600 ? "tablet" : "mobile";
}

// Mirrors of the values in design.StyleProps.
export const imageRatios = ["natural", "1:1", "4:3", "3:2", "16:9", "21:9", "3:4", "2:3", "9:16"];
export const imagePositions = ["center", "top", "bottom", "left", "right", "top left", "top right", "bottom left", "bottom right"];

// A section with pending set is in the schema but not offered yet: the
// targets do not compile it (ready.ts).
export const styleSections: {
  label: string;
  message?: Message;
  icon: IconName;
  tab: StyleTab;
  props: StyleProp[];
  pending?: boolean;
}[] = [
  {
    label: "Dimensions", icon: "width", tab: "layout",
    props: [
      { key: "boxWidth", label: "Width", kind: "length" },
      { key: "boxHeight", label: "Height", kind: "length" },
    ],
  },
  {
    label: "Size limits", message: "inspector.limits", icon: "height", tab: "layout",
    props: [
      { key: "minWidth", label: "Min width", kind: "length" },
      { key: "maxWidth", label: "Max width", kind: "length" },
      { key: "minHeight", label: "Min height", kind: "length" },
      { key: "maxHeight", label: "Max height", kind: "length" },
    ],
  },
  {
    // Schema 28: how a photo fills its box (design.ImageFrameProp).
    label: "Photo shape and fit", icon: "image", tab: "layout",
    props: [
      { key: "imageRatio", label: "Shape", kind: "enum", values: imageRatios },
      { key: "imageFit", label: "Fit in the shape", kind: "enum", values: ["cover", "contain", "fill"] },
      { key: "imagePosition", label: "Part to keep in view", kind: "enum", values: imagePositions },
    ],
  },
  {
    // Schema 28, slideshows only (design.SlideshowStyleProp).
    label: "Slides in view", icon: "slides", tab: "layout",
    props: [
      { key: "slidesShown", label: "Slides at once", kind: "enum", values: ["1", "2", "3", "4", "5", "6"] },
      { key: "slideGap", label: "Space between slides", kind: "length" },
    ],
  },
  {
    label: "Background", icon: "background", tab: "appearance",
    props: [
      { key: "background", label: "Colour", kind: "color" },
      { key: "backgroundImage", label: "Image", kind: "image" },
      { key: "backgroundSize", label: "Image size", kind: "enum", values: ["cover", "contain", "auto"] },
      { key: "backgroundWidth", label: "Image width", kind: "length" },
      { key: "backgroundRepeat", label: "Repeat the image", kind: "enum", values: ["no-repeat", "repeat", "repeat-x", "repeat-y"] },
      { key: "backgroundPosition", label: "Image position", kind: "enum", values: imagePositions },
      { key: "backgroundInset", label: "Distance from that edge", kind: "length" },
    ],
  },
  {
    label: "Text", icon: "font", tab: "appearance",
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
      { key: "textDecoration", label: "Underline", kind: "enum", values: ["none", "underline"] },
      { key: "textWrap", label: "Line lengths", kind: "enum", values: ["wrap", "balance"] },
      { key: "textAlign", label: "Alignment", kind: "enum", values: ["left", "center", "right"] },
      { key: "maxFontSize", label: "Largest size", kind: "length" },
    ],
  },
  {
    label: "Spacing", icon: "spacing", tab: "layout",
    props: [
      { key: "padding", label: "Padding", kind: "box" },
      { key: "margin", label: "Margin", kind: "box" },
      ...directedSpacing,
    ],
  },
  {
    label: "Border", icon: "border", tab: "appearance",
    props: [
      { key: "borderWidth", label: "Width", kind: "box" },
      { key: "borderStyle", label: "Style", kind: "enum", values: ["none", "solid", "dashed", "dotted"] },
      { key: "borderSides", label: "Edges", kind: "enum", values: ["all", "top", "right", "bottom", "left", "top bottom"] },
      { key: "borderColor", label: "Colour", kind: "color" },
      { key: "borderRadius", label: "Corners", kind: "box" },
    ],
  },
  {
    label: "Positioning", message: "style.positioning", icon: "pin", tab: "layout",
    props: [
      { key: "position", label: "Position", kind: "enum", values: ["static", "relative", "absolute", "sticky", "fixed"] },
      { key: "offsetTop", label: "Top offset", kind: "offset" },
      { key: "offsetRight", label: "Right offset", kind: "offset" },
      { key: "offsetBottom", label: "Bottom offset", kind: "offset" },
      { key: "offsetLeft", label: "Left offset", kind: "offset" },
      { key: "zIndex", label: "Stacking order", kind: "stack" },
      { key: "appears", label: "Appears", kind: "enum", values: ["always", "scrolled"] },
    ],
  },
  {
    label: "Visibility", message: "inspector.visibility", icon: "hidden", tab: "layout",
    props: [{ key: "hidden", label: "Hidden", kind: "enum", values: ["true", "false"] }],
  },
  {
    label: "Shadow", icon: "shadow", tab: "appearance",
    props: [{ key: "shadow", label: "Shadow", kind: "enum", values: ["none", "small", "medium", "large"] }],
  },
  {
    // S5 (R16): the atlas's Effects, Texture, Fixed/Scroll and Video.
    label: "Gradient and texture", icon: "gradient", tab: "appearance",
    pending: !ready.regionDepth,
    props: [
      { key: "backgroundOverlay", label: "Overlay colour", kind: "color" },
      { key: "backgroundOverlayOpacity", label: "Overlay opacity (%)", kind: "percent" },
      { key: "gradientType", label: "Gradient shape", kind: "enum", values: ["linear", "radial"] },
      { key: "gradientFrom", label: "Gradient from", kind: "color" },
      { key: "gradientFromStop", label: "First colour position (%)", kind: "percent" },
      { key: "gradientVia", label: "Gradient middle colour", kind: "color" },
      { key: "gradientViaStop", label: "Middle colour position (%)", kind: "percent" },
      { key: "gradientTo", label: "Gradient to", kind: "color" },
      { key: "gradientToStop", label: "Last colour position (%)", kind: "percent" },
      { key: "gradientAngle", label: "Gradient angle", kind: "turn" },
      { key: "texture", label: "Texture", kind: "enum", values: ["dots", "grid", "lines", "diagonal", "cross"] },
      { key: "textureOpacity", label: "Pattern opacity (%)", kind: "percent" },
      { key: "textureTone", label: "Texture tone", kind: "enum", values: ["dark", "light"] },
      { key: "backgroundAttachment", label: "Image scrolls", kind: "enum", values: ["scroll", "fixed"] },
      { key: "backgroundVideo", label: "Background video", kind: "video" },
    ],
  },
  {
    // S6b (R18): the atlas's Angle and Entrance effects. An animation
    // plays once as the page opens, never with reduced motion.
    label: "Motion", icon: "history", tab: "motion",
    pending: !ready.s6b,
    props: [
      { key: "rotate", label: "Rotate (degrees)", kind: "angle" },
      { key: "animation", label: "Entrance", kind: "enum", values: ["fade", "rise", "zoom", "slide-left", "slide-right"] },
      { key: "animationDelay", label: "Entrance delay (ms)", kind: "enum", values: ["0", "150", "300", "600", "1000"] },
    ],
  },
];

export const styleProps: StyleProp[] = [
  ...styleSections.flatMap((s) => s.props),
  // Grid has one staged Inspector control for these properties.
  { key: "rowGap", label: "Row gap", kind: "length" },
  { key: "columnGap", label: "Column gap", kind: "length" },
  { key: "advancedCss", label: "Advanced CSS", kind: "declarations" },
];
const styleTabByKey = new Map([
  ...styleSections.flatMap(({ tab, props }) => props.map(({ key }) => [key, tab] as const)),
  ["rowGap", "layout"] as const, ["columnGap", "layout"] as const,
]);
export const inspectorStyleTab = (key: string): StyleTab => styleTabByKey.get(key) ?? "appearance";

// wholeProps cannot differ per device and apply only to containers and the
// page body (design.WholeProps): targets add markup for them, not CSS.
export const wholeProps = ["backgroundVideo"];

// styleKey is the prop name for a style property on a device.
export const styleKey = (key: string, device: Device) => (device ? `${key}@${device}` : key);

// Desktop inherits tablet, which inherits the base value. Mobile also
// inherits the base, but never passes its overrides to larger sizes.
export function inheritedStyle(node: DNode, key: string, device: Device): string {
  const p = node.props ?? {};
  const edge = inheritedSpacing(p, key, device);
  if (edge !== undefined) return edge;
  if (device === "desktop") return p[`${key}@tablet`] ?? p[key] ?? "";
  if (device === "tablet" || device === "mobile") return p[key] ?? "";
  return "";
}

/** Whether an element is hidden on phones, tablets and desktops. */
export function hiddenOn(props: Record<string, string | undefined>): Record<PreviewDevice, boolean> {
  const base = props.hidden || "false", tablet = props["hidden@tablet"] || base;
  return {
    mobile: (props["hidden@mobile"] || base) === "true",
    tablet: tablet === "true",
    desktop: (props["hidden@desktop"] || tablet) === "true",
  };
}

/** The shortest settings that hide an element on exactly these sizes. A
 * tablet setting also reaches desktops, so a desktop may need its own "no". */
export function hiddenProps(hide: Record<PreviewDevice, boolean>): Record<string, string> {
  if (hide.mobile && hide.tablet && hide.desktop) return { hidden: "true", "hidden@mobile": "", "hidden@tablet": "", "hidden@desktop": "" };
  return {
    hidden: "",
    "hidden@mobile": hide.mobile ? "true" : "",
    "hidden@tablet": hide.tablet ? "true" : "",
    "hidden@desktop": hide.desktop === hide.tablet ? "" : String(hide.desktop),
  };
}

// The canvas value can supply a fallback only when it shows the requested
// override, or when the property has no override there and All is edited.
export function matchesRenderedStyle(node: DNode, key: string, editing: Device, preview?: PreviewDevice): boolean {
  if (!preview) return false;
  if (editing === preview) return true;
  if (editing !== "") return false;
  const p = node.props ?? {};
  const overridden = (device: Device) => !!p[styleKey(key, device)] || spacingOverrides(p, key, device);
  return !overridden(preview) && (preview !== "desktop" || !overridden("tablet"));
}

// styledProps counts the style values a node sets, per device.
export function styleCount(node: DNode, device: Device): number {
  const p = node.props ?? {};
  return styleProps.filter((s) => (p[styleKey(s.key, device)] ?? "") !== "").length;
}
