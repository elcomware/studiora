import { useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Glyph, useGlyphLabel, shapeNames } from "./IconField";
import "./shape-picker.css";

export function ShapePicker({ onChoose }: { onChoose: (name: (typeof shapeNames)[number]) => boolean }) {
  const { text } = useText();
  const glyphLabel = useGlyphLabel();
  const [failed, setFailed] = useState(false);
  return (
    <>
      <div className="shape-picker">
        {shapeNames.map(name => (
          <button type="button" key={name} onClick={() => setFailed(!onChoose(name))}>
            <Glyph name={name} size={38} />
            {glyphLabel(name)}
          </button>
        ))}
      </div>
      {failed && <p role="alert">{text("containers.noTarget")}</p>}
    </>
  );
}

export default ShapePicker;
