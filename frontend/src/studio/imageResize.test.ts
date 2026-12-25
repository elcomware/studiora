import { describe, expect, it } from "vitest";
import { imageSizeProps, resizeImage, type ImageFrame } from "./imageResize";

const frame: ImageFrame = { width: 400, height: 200, room: 800, shift: 0, scale: 1, percent: false, fixedHeight: false };

describe("resizing a photo on the canvas", () => {
  it("follows the pointer from a side, keeps proportions from a corner, and stops at the room", () => {
    expect(resizeImage(frame, "e", 60, 90)).toEqual({ width: 460 });
    expect(resizeImage({ ...frame, scale: 0.5 }, "e", 30, 0)).toEqual({ width: 460 });
    expect(resizeImage(frame, "se", 10, 50)).toEqual({ width: 500 });
    expect(resizeImage({ ...frame, fixedHeight: true }, "se", 100, 0)).toEqual({ width: 500, height: 250 });
    expect(resizeImage(frame, "e", 5000, 0)).toEqual({ width: 800 });
    expect(resizeImage(frame, "e", -5000, 0)).toEqual({ width: 24 });
    expect(resizeImage(frame, "s", 70, 30)).toEqual({ height: 230 });
    expect(resizeImage(frame, "e", 0, 0)).toEqual({});
  });
  it("moves both sides of a centred photo and only the free side of an aligned one", () => {
    expect(resizeImage({ ...frame, shift: 0.5 }, "e", 20, 0)).toEqual({ width: 440 });
    expect(resizeImage({ ...frame, shift: 1 }, "w", -20, 0)).toEqual({ width: 420 });
    expect(resizeImage({ ...frame, shift: 1 }, "e", 20, 0)).toEqual({});
    expect(resizeImage(frame, "w", -20, 0)).toEqual({});
  });
});

describe("saving a photo's size", () => {
  const image = (props: Record<string, string> = {}) => ({ type: "image", props: { src: "asset:a.png", ...props } });
  it("writes the edited screen size and keeps a percentage a percentage", () => {
    expect(imageSizeProps(image(), "desktop", frame, { width: 460 })).toEqual({ "boxWidth@desktop": "460px" });
    expect(imageSizeProps(image({ boxWidth: "50%" }), "mobile", { ...frame, percent: true }, { width: 300 }))
      .toEqual({ "boxWidth@mobile": "37.5%" });
    expect(imageSizeProps(image(), "desktop", frame, {})).toEqual({});
  });
  it("turns an older single width into the all-sizes Width", () => {
    expect(imageSizeProps(image({ width: "50%", "width@tablet": "40%" }), "desktop", { ...frame, percent: true }, { width: 200 })).toEqual({
      width: "", boxWidth: "50%", "width@tablet": "", "boxWidth@tablet": "40%", "boxWidth@desktop": "25%",
    });
  });
  it("crops when a height is dragged, without overriding a chosen fit", () => {
    expect(imageSizeProps(image({ imageRatio: "4:3" }), "tablet", frame, { height: 230 })).toEqual({
      "boxWidth@tablet": "400px", "boxHeight@tablet": "230px", "imageRatio@tablet": "natural", "imageFit@tablet": "cover",
    });
    expect(imageSizeProps(image({ boxWidth: "300px", imageFit: "contain" }), "tablet", frame, { height: 230 }))
      .toEqual({ "boxHeight@tablet": "230px" });
  });
});
