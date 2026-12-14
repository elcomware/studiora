import vocabularyGo from "../../../internal/domain/design/vocabulary.go?raw";
import { describe, expect, it } from "vitest";
import { listMarkerOptions } from "./ListMarkerField";

describe("list marker choices", () => {
  it("exposes the portable marker vocabulary and the unset option", () => {
    const match = /var ListMarkers = \[\]string\{([^\n]+)\}/.exec(vocabularyGo);
    const markers = [...match![1].matchAll(/"([^"]+)"/g)].map((item) => item[1]);
    expect(listMarkerOptions.map(([value]) => value)).toEqual(["", ...markers]);
  });
});
