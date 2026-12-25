import { expect, it } from "vitest";
import type { DNode } from "./doc";
import { readGallery, writeGallery } from "./galleryModel";

const section: DNode = { type: "group", props: { galleryLayout: "grid", galleryColumns: "4" }, children: [
  { type: "group", props: { sectionSlot: "body" }, children: [{ type: "image", props: { src: "asset:a.png" } }] },
] };

it("keeps a gallery's columns while its layout has columns", () => {
  const draft = readGallery(section)!;
  expect(draft.columns).toBe("4");
  expect(writeGallery(section, draft)).toEqual(section);
  expect(writeGallery(section, { ...draft, layout: "masonry", columns: "3" }).props).toEqual({ galleryLayout: "masonry", galleryColumns: "3" });
  expect(writeGallery(section, { ...draft, columns: "" }).props).toEqual({ galleryLayout: "grid" });
  expect(writeGallery(section, { ...draft, layout: "slider" }).props).toEqual({ galleryLayout: "slider" });
});
