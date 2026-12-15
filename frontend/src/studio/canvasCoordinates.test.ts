import { expect, it } from "vitest";
import { frameViewportPoint, needsHostCanvasInput } from "./canvasCoordinates";

it("maps a scaled, panned canvas to its unscaled viewport", () => {
  const bounds = { left: 80, top: 120, width: 640, height: 400 };
  const viewport = { width: 1280, height: 800 };
  expect(frameViewportPoint(bounds, viewport, { clientX: 300, clientY: 230 })).toEqual({ clientX: 440, clientY: 220 });
  expect(frameViewportPoint(bounds, viewport, { clientX: 721, clientY: 230 })).toBeNull();
  expect(frameViewportPoint({ ...bounds, height: 0 }, viewport, { clientX: 300, clientY: 230 })).toBeNull();
});

it("uses the host plane for Safari and native WebKit without changing Chromium", () => {
  expect(needsHostCanvasInput("Mozilla/5.0 AppleWebKit/605.1.15 Version/17.5 Safari/605.1.15")).toBe(true);
  expect(needsHostCanvasInput("Mozilla/5.0 AppleWebKit/605.1.15 (KHTML, like Gecko)")).toBe(true);
  expect(needsHostCanvasInput("Mozilla/5.0 AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36")).toBe(false);
});
