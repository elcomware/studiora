"""Instrument a temporary native-smoke checkout, never the production binary."""
from pathlib import Path
import sys

root = Path(sys.argv[1])
def replace(path, before, after):
    f = root / path
    text = f.read_text()
    if text.count(before) != 1:
        raise ValueError(f"Expected one instrumentation anchor in {path}: {before!r}")
    f.write_text(text.replace(before, after))

trace = root / "frontend/src/close-trace.ts"
trace.write_text("""const trace: unknown[][] = [];
export function record(event: string, data: unknown = null) {
  if (trace.length < 320) trace.push([performance.now(), event, data]);
}
export function report() { return JSON.stringify(trace); }
export function headings(doc: unknown): string[] {
  const out: string[] = [];
  function walk(v: unknown) {
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (v === null || typeof v !== "object" || out.length >= 12) return;
    const node = v as { type?: string; props?: { text?: string } };
    if (node.type === "heading" && typeof node.props?.text === "string") out.push(node.props.text.slice(0, 100));
    Object.values(v).forEach(walk);
  }
  walk(doc);
  return out;
}
document.addEventListener("keydown", e => {
  if (e.target instanceof HTMLElement && e.target.closest(".rich-text")) record("keydown", e.key);
}, true);
""")

replace("frontend/src/App.tsx",
        'import { Events } from "@wailsio/runtime";',
        'import { Events } from "@wailsio/runtime";\nimport { record, report } from "./close-trace";')
replace("frontend/src/App.tsx", 'if (!Number.isSafeInteger(token) || token < 1) return;',
        'if (!Number.isSafeInteger(token) || token < 1) return;\n      record("native-close-request", token);')
replace("frontend/src/App.tsx", 'await Desktop.CompleteNativeClose(token, leave);',
        'record("native-close-answer", leave);\n        await Desktop.CompleteNativeClose(token, leave, report());')
replace("frontend/src/studio/richtext.tsx", 'import { useText } from "../i18n/InterfaceLanguage";',
        'import { useText } from "../i18n/InterfaceLanguage";\nimport { record } from "../close-trace";')
replace("frontend/src/studio/richtext.tsx", '    props.onChange(out.text, out.formatted ? out.rich : "");',
        '    record("richtext-input", out.text.slice(0, 100));\n    props.onChange(out.text, out.formatted ? out.rich : "");')
replace("frontend/src/studio/Studio.tsx", 'import { snapshotKey, stageEditorDraft, useAutosave, type SaveState } from "./useAutosave";',
        'import { snapshotKey, stageEditorDraft, useAutosave, type SaveState } from "./useAutosave";\nimport { headings, record } from "../close-trace";')
replace("frontend/src/studio/Studio.tsx", '        const s = statusRef.current;',
        '        const s = statusRef.current;\n        record("close-guard", [s, docRef.current?.revision, headings(docRef.current)]);')
replace("frontend/src/studio/Studio.tsx", '    const next = stageEditorDraft(docRef, draft);',
        '    const next = stageEditorDraft(docRef, draft);\n    record("staged", [next.revision, headings(next)]);')
replace("frontend/src/studio/useAutosave.ts", 'import type { Doc } from "./doc";',
        'import type { Doc } from "./doc";\nimport { headings, record } from "../close-trace";')
replace("frontend/src/studio/useAutosave.ts", '        const outcome = await Desktop.SaveDesign(dir, fromDoc(snapshot));',
        '        record("save-submit", [snapshot.revision, headings(snapshot)]);\n        const outcome = await Desktop.SaveDesign(dir, fromDoc(snapshot));')
replace("frontend/src/studio/useAutosave.ts", '        const changed = current !== snapshot;',
        '        const changed = current !== snapshot;\n        record("save-ack", [saved.revision, changed, headings(current)]);')

replace("frontend/bindings/studiora/internal/presentation/desktop/api.ts",
        'CompleteNativeClose(token: number, leave: boolean)',
        'CompleteNativeClose(token: number, leave: boolean, trace: string)')
replace("frontend/bindings/studiora/internal/presentation/desktop/api.ts",
        '$Call.ByID(253878456, token, leave)', '$Call.ByID(253878456, token, leave, trace)')
replace("internal/presentation/desktop/api.go", '\t"errors"\n', '\t"errors"\n\t"fmt"\n')
replace("internal/presentation/desktop/api.go", 'func (a *API) CompleteNativeClose(token int, leave bool) {',
        'func (a *API) CompleteNativeClose(token int, leave bool, trace string) {\n\tfmt.Printf("STUDIORA_SYNTHETIC_NATIVE_TRACE %s\\n", trace)')
