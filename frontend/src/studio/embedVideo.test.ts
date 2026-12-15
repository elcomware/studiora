import { expect, it } from "vitest";
import { parseEmbedVideo } from "./embedVideo";

it("uses the ID and provider from ordinary HTTPS video links", () => {
  expect(parseEmbedVideo("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=30", "vimeo")).toEqual({ provider: "youtube", id: "dQw4w9WgXcQ" });
  expect(parseEmbedVideo("https://youtu.be/dQw4w9WgXcQ", "youtube")).toEqual({ provider: "youtube", id: "dQw4w9WgXcQ" });
  expect(parseEmbedVideo("https://player.vimeo.com/video/76979871", "youtube")).toEqual({ provider: "vimeo", id: "76979871" });
  expect(parseEmbedVideo("76979871", "vimeo")).toEqual({ provider: "vimeo", id: "76979871" });
});

it("does not interpret lookalike, credentialed or malformed links as a video source", () => {
  for (const value of ["https://", "https://youtube.com.invalid/watch?v=dQw4w9WgXcQ",
    "https://guest@youtube.com/watch?v=dQw4w9WgXcQ", "https://youtu.be/too-short", "javascript:alert(1)"]) {
    expect(parseEmbedVideo(value, "youtube"), value).toBeUndefined();
  }
});
