import type { DNode } from "./doc";

export const galleryLayouts = ["grid", "masonry", "mosaic", "slider", "filmstrip"] as const;
export type GalleryLayout = typeof galleryLayouts[number];
export const galleryCrops = ["natural", "square", "portrait", "landscape"] as const;
export type GalleryPhoto = { key: string; node: DNode };
/** "" keeps the responsive default. Only these layouts have columns to count. */
export const galleryColumnCounts = ["", "2", "3", "4", "5", "6"] as const;
export const hasGalleryColumns = (layout: GalleryLayout) => layout === "grid" || layout === "masonry" || layout === "mosaic";
export type GalleryDraft = { layout: GalleryLayout; photos: GalleryPhoto[]; columns?: string };
export const gallerySource = ({ node }: GalleryPhoto) => node.props?.src ?? "";
const bodySlot = (node: DNode) => node.children?.findIndex(child => child.props?.sectionSlot === "body") ?? -1;

export function readGallery(node?: DNode): GalleryDraft | undefined {
  const layout = galleryLayouts.find(name => name === node?.props?.galleryLayout);
  if (!layout || !node) return;
  const photos = (node.children?.[bodySlot(node)]?.children ?? []).filter(child => child.type === "image")
    .map((child, index) => ({ key: `saved-${index}`, node: child }));
  return { layout, photos, columns: node.props?.galleryColumns ?? "" };
}

export function writeGallery(node: DNode, draft: GalleryDraft): DNode {
  const bodyIndex = bodySlot(node);
  const children = [...(node.children ?? [])];
  const body: DNode = children[bodyIndex] ?? { type: "group", props: { sectionSlot: "body" } };
  const photos = draft.photos.map(item => item.node);
  let imageIndex = 0;
  const content: DNode[] = [];
  for (const child of body.children ?? []) {
    if (child.type === "image") {
      if (imageIndex < photos.length) content.push(photos[imageIndex++]);
    } else {
      content.push(child);
    }
  }
  content.push(...photos.slice(imageIndex));
  if (bodyIndex < 0) children.push({ ...body, children: content });
  else children[bodyIndex] = { ...body, children: content };
  const props: Record<string, string> = { ...node.props, galleryLayout: draft.layout };
  delete props.galleryColumns;
  if (draft.columns && hasGalleryColumns(draft.layout)) props.galleryColumns = draft.columns;
  return { ...node, props, children };
}
