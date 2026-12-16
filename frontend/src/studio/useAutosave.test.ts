import { describe, expect, it } from "vitest";
import { setProp, getNode, type Doc } from "./doc";
import { stageEditorDraft } from "./useAutosave";
import simpleJSON from "../../../starters/designs/simple.json?raw";

describe("Studio autosave draft staging", () => {
  it("keeps the acknowledged revision when an edit was built before React rendered it", () => {
    const base: Doc = { ...JSON.parse(simpleJSON), revision: 13 };
    const textPath = "page:home/0";
    const ref = { current: base };
    const nextTypedDraft = setProp(base, textPath, "text", "The full edit survives");
    // SaveDesign already wrote revision 14, but a still-mounted input uses
    // the previous render. The next save reads ref.current, not React state.
    ref.current = { ...base, revision: 14 };
    const submitted = stageEditorDraft(ref, nextTypedDraft);
    expect(ref.current).toBe(submitted);
    expect(submitted.revision).toBe(14);
    expect(getNode(submitted, textPath)?.props?.text).toBe("The full edit survives");
    expect(submitted.pages).toBe(nextTypedDraft.pages);
    expect(nextTypedDraft.revision).toBe(13);
  });
});
