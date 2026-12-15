import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { ToolDialog } from "./ToolDialog";
import "./advanced-css.css";

// Keep this conservative syntax check in sync with design.ElementDeclarations.
// The backend revalidates every declaration before storing or rendering it.
const functions = new Set(("blur brightness calc circle clamp color color-mix conic-gradient contrast cubic-bezier " +
  "drop-shadow ellipse fit-content grayscale hsl hsla hue-rotate hwb inset invert lab lch linear-gradient matrix " +
  "matrix3d max min minmax oklab oklch opacity perspective polygon radial-gradient repeat repeating-conic-gradient " +
  "repeating-linear-gradient repeating-radial-gradient rgb rgba rotate rotatex rotatey rotatez saturate scale " +
  "scale3d scalex scaley sepia skew skewx skewy steps translate translate3d translatex translatey var").split(" "));

export function isValidElementCSS(input: string): boolean {
  if (input.length > 4096 || input.includes("/*") || input.includes("*/")) return false;
  return input.split(";").every(declaration => {
    if (!declaration.trim()) return true;
    const separator = declaration.indexOf(":");
    if (separator < 0) return false;
    const name = declaration.slice(0, separator).trim();
    const value = declaration.slice(separator + 1).trim();
    if (!/^[a-z][a-z0-9-]{0,63}$/.test(name) || !/^[a-zA-Z0-9_#(),.+*/% \t\r\n-]+$/.test(value)) return false;
    let depth = 0;
    for (const ch of value) {
      if (ch === "(") depth++;
      if (ch === ")" && --depth < 0) return false;
    }
    return depth === 0 &&
      Array.from(value.matchAll(/([a-zA-Z_][a-zA-Z0-9_-]*)[ \t\r\n]*\(/g)).every(match => functions.has(match[1].toLowerCase())) &&
      CSS.supports(name, value);
  });
}

export function AdvancedCSS(props: {
  scope: string; value: string; inherited: string; onApply: (value: string) => void; onClose: () => void;
}) {
  const { text } = useText();
  const id = useId();
  const [draft, setDraft] = useState(props.value);
  const valid = isValidElementCSS(draft);
  const changed = draft.trim() !== props.value;
  return (
    <ToolDialog size="standard" stable icon="code" focusId={id}
      title={text("advancedCss.title")} hint={text("advancedCss.scope", { scope: props.scope })}
      onClose={props.onClose} actions={<>
        <button type="button" onClick={props.onClose}>{text("common.cancel")}</button>
        <button type="button" className="primary" disabled={!valid || !changed}
          onClick={() => props.onApply(draft.trim())}>{text("advancedCss.apply")}</button>
      </>} status={valid ? undefined : <span role="status">{text("advancedCss.invalid")}</span>}>
      <div className="field">
        <label htmlFor={id}>{text("advancedCss.declarations")}</label>
        <textarea id={id} className="element-css-field" rows={10} spellCheck={false} autoCapitalize="off" autoComplete="off" dir="ltr" maxLength={4096}
          placeholder="opacity: .9;" aria-invalid={!valid || undefined} aria-describedby={`${id}-hint`}
          value={draft} onChange={e => setDraft(e.target.value)} />
        <p className="muted small" id={`${id}-hint`}>{text("advancedCss.hint")}</p>
        {props.inherited && <details><summary>{text("advancedCss.inherited")}</summary><pre className="element-css-inherited">{props.inherited}</pre></details>}
      </div>
    </ToolDialog>
  );
}
