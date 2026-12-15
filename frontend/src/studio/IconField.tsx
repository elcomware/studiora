import { useId } from "react";
import glyphs from "../../../internal/domain/design/icons.json";
import { useText } from "../i18n/InterfaceLanguage";

const labels = {
  "arrow-left": "Left arrow",
  "arrow-right": "Right arrow",
  calendar: "Calendar",
  cart: "Cart",
  chat: "Chat",
  check: "Check mark",
  clock: "Clock",
  globe: "Globe",
  heart: "Heart",
  home: "Home",
  info: "Information",
  leaf: "Leaf",
  mail: "Mail",
  "map-pin": "Map pin",
  phone: "Phone",
  search: "Search",
  "shape-circle": "Circle",
  "shape-diamond": "Diamond",
  "shape-flag": "Flag",
  "shape-wave": "Wave",
  star: "Star",
  user: "User",
} satisfies Record<keyof typeof glyphs, string>;

const names = Object.keys(glyphs).sort() as (keyof typeof glyphs)[];
export const shapeNames = ["shape-wave", "shape-flag", "shape-circle", "shape-diamond"] as const;
export const glyphLabel = (name: keyof typeof glyphs) => labels[name];

export function Glyph({ name, size = 18 }: { name: keyof typeof glyphs; size?: number }) {
  // Only build-time SVG from the shared catalogue, never project content.
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"
    dangerouslySetInnerHTML={{ __html: glyphs[name] }} />;
}

export function IconField({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const { caption, text } = useText();
  const id = useId();
  const selected = names.find((name) => name === value);
  return (
    <details className="inspector-icons">
      <summary>
        <span id={id}>{text("inspector.chooseIcon")}</span>
        {selected && <span className="inspector-current-icon"><Glyph name={selected} /> {caption(labels[selected])}</span>}
      </summary>
      <div className="inspector-icon-options" role="radiogroup" aria-labelledby={id}>
        {names.map((name) => (
          <label key={name}>
            <input type="radio" name={id} value={name} checked={name === value} onChange={() => onChange(name)} />
            <span><Glyph name={name} /> {caption(labels[name])}</span>
          </label>
        ))}
      </div>
    </details>
  );
}
