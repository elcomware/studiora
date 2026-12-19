import { describe, expect, it } from "vitest";
import { resizeBox, type BoxFrame } from "./boxResizeGeometry";

const frame: BoxFrame = {
  width: 280, height: 160, minWidth: 80, maxWidth: 420, minHeight: 72, maxHeight: 360,
  marginLeft: 24, marginTop: 18, scale: .5, pinLeft: true, pinTop: true,
};

describe("physical canvas box handles", () => {
  it("changes only the driven dimension and scales mouse movement", () => {
    expect(resizeBox(frame, "e", 20, 50)).toEqual({ boxWidth: "320px" });
    expect(resizeBox(frame, "s", -70, 10)).toEqual({ boxHeight: "180px" });
    expect(resizeBox(frame, "se", 20, 10)).toEqual({ boxWidth: "320px", boxHeight: "180px" });
    expect(resizeBox(frame, "se", 0, 0)).toEqual({});
  });
  it("keeps the opposing edges at their original position", () => {
    expect(resizeBox(frame, "sw", 20, 10)).toEqual({ boxWidth: "240px", marginLeft: "64px", boxHeight: "180px" });
    expect(resizeBox(frame, "nw", 15, 12)).toEqual({ boxWidth: "250px", marginLeft: "54px", boxHeight: "136px", marginTop: "42px" });
    expect(resizeBox(frame, "nw", -50, -30)).toEqual({ boxWidth: "304px", marginLeft: "0px", boxHeight: "178px", marginTop: "0px" });
  });
  it("mirrors physical start anchoring in RTL and keeps measured collapse limits", () => {
    expect(resizeBox({ ...frame, rtl: true, marginRight: 24 }, "ne", -15, 12))
      .toEqual({ boxWidth: "250px", marginRight: "54px", boxHeight: "136px", marginTop: "42px" });
    expect(resizeBox({ ...frame, rtl: true, marginRight: 24 }, "w", -20, 0)).toEqual({ boxWidth: "320px" });
    expect(resizeBox({ ...frame, marginTop: 25, minMarginTop: 16 }, "n", 0, -20))
      .toEqual({ boxHeight: "169px", marginTop: "16px" });
  });
  it("honours parent size, minima and tracks whose start edge is unavailable", () => {
    expect(resizeBox(frame, "se", 200, -300)).toEqual({ boxWidth: "420px", boxHeight: "72px" });
    expect(resizeBox({ ...frame, pinTop: false }, "nw", 15, 12)).toEqual({});
    expect(resizeBox({ ...frame, pinLeft: false }, "w", 15, 0)).toEqual({});
  });
});
