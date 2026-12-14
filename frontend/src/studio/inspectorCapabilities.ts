import type { DNode } from "./doc";
import { styleKey, type Device } from "./styles";

const noTypography = new Set(["image", "video", "site-logo", "post-image", "icon", "separator", "spacer", "social-link", "social-links"]);
const typography = new Set(["color", "fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "textTransform", "textAlign"]);
const backgroundLayers = new Set(["backgroundImage", "backgroundSize", "backgroundPosition", "backgroundOverlay", "backgroundOverlayOpacity", "gradientFrom", "gradientTo", "gradientAngle", "texture", "textureTone", "backgroundAttachment"]);
const boxLayers = new Set(["group", "columns", "column", "table", "slideshow", "slide", "area", "part", "content", "menu", "list", "post-list"]);
// Intersection of HTML SupportsBackgroundVideo and WordPress backgroundVideoBlock.
const backgroundVideo = new Set(["group", "columns", "column", "table", "slideshow", "slide", "area"]);
const noPortableStyles = new Set(["table-row", "table-cell", "social-link"]);

export const hasInspectorTypography = (type: string) => !noTypography.has(type) && !noPortableStyles.has(type);

export function supportsInspectorStyle(node: DNode, key: string): boolean {
  const { type } = node;
  if (noPortableStyles.has(type)) return false;
  if (key === "boxHeight" && type === "spacer") return false;
  if (key === "boxWidth" && (type === "image" || type === "site-logo") && node.props?.width) return false;
  if (key === "backgroundVideo") return backgroundVideo.has(type);
  if (backgroundLayers.has(key)) return boxLayers.has(type);
  if (typography.has(key)) return (type === "icon" && key === "color") || hasInspectorTypography(type);
  return true;
}

// A hidden-for-new-edits legacy setting remains visible in the exact scope
// where it is stored, so opening an existing project never throws data away.
export function authoredInspectorStyle(node: DNode, key: string, device: Device): boolean {
  return Boolean(node.props?.[styleKey(key, device)]);
}
