import type { DNode } from "./doc";
import { styleKey, type Device, type InspectorTab } from "./styles";

const noTypography = new Set(["image", "video", "site-logo", "post-image", "icon", "separator", "spacer", "social-link", "social-links"]);
const typography = new Set(["color", "fontFamily", "fontSize", "maxFontSize", "fontWeight", "lineHeight", "letterSpacing", "textTransform", "textDecoration", "textWrap", "textAlign"]);
const backgroundLayers = new Set(["backgroundImage", "backgroundSize", "backgroundWidth", "backgroundRepeat", "backgroundPosition", "backgroundInset", "backgroundOverlay", "backgroundOverlayOpacity", "gradientType", "gradientFrom", "gradientFromStop", "gradientVia", "gradientViaStop", "gradientTo", "gradientToStop", "gradientAngle", "texture", "textureTone", "textureOpacity", "backgroundAttachment"]);
const imageFrame = new Set(["imageFit", "imageRatio", "imagePosition"]);
const boxLayers = new Set(["group", "columns", "column", "table", "slideshow", "slide", "tabs", "tab", "choice", "form", "area", "part", "content", "menu", "list", "post-list"]);
// Intersection of HTML SupportsBackgroundVideo and WordPress backgroundVideoBlock.
const backgroundVideo = new Set(["group", "columns", "column", "table", "slideshow", "slide", "area"]);
const noPortableStyles = new Set(["table-row", "table-cell", "social-link"]);

export const hasInspectorTypography = (type: string) => !noTypography.has(type) && !noPortableStyles.has(type);

export function supportsInspectorStyle(node: DNode, key: string): boolean {
  const { type } = node;
  if (noPortableStyles.has(type)) return false;
  // Only its tab shows or hides a panel, and the panel fills the group.
  if (type === "tab" && (key === "hidden" || key === "position" || key === "boxWidth")) return false;
  if (key === "boxHeight" && type === "spacer") return false;
  if (key === "boxWidth" && (type === "image" || type === "site-logo") && node.props?.width) return false;
  // A column has its own Width, which the row shares out.
  if (key === "boxWidth" && type === "column") return false;
  if (key === "backgroundVideo") return backgroundVideo.has(type);
  if (imageFrame.has(key)) return type === "image";
  if (key === "slidesShown" || key === "slideGap") return type === "slideshow";
  if (backgroundLayers.has(key)) return boxLayers.has(type);
  if (typography.has(key)) return (type === "icon" && key === "color") || hasInspectorTypography(type);
  return true;
}

// A hidden-for-new-edits legacy setting remains visible in the exact scope
// where it is stored, so opening an existing project never throws data away.
export function authoredInspectorStyle(node: DNode, key: string, device: Device): boolean {
  return Boolean(node.props?.[styleKey(key, device)]);
}

// Intrinsic fields and ribbon shortcuts share the same destination. The
// saved vocabulary is unchanged; these rules only group the editing controls.
const layoutFields = new Set(["tag", "layout", "justify", "gap", "itemGap", "width", "height", "ratio", "align", "listColumns", "descriptionLayout"]);
export function inspectorFieldTab(type: string, key: string): InspectorTab {
  if (layoutFields.has(key)) return "layout";
  if ((type === "video" && (key === "loop" || key === "autoplay")) ||
      (type === "slideshow" && (key === "transition" || key === "interval" || key === "autoplay"))) return "motion";
  if ((type === "slideshow" && (key === "arrows" || key === "dots" || key === "arrowPlacement")) ||
      (type === "tabs" && key.startsWith("tabs")) ||
      (type === "choice" && ["choiceStyle", "choiceWidth", "choiceColor"].includes(key)) ||
      (type === "form" && key === "formStyle") ||
      (type === "menu" && /^active|^panelB/.test(key)) ||
      ((type === "button" || type === "separator") && key === "style") ||
      (type === "social-links" && key === "size")) return "appearance";
  return "content";
}
