import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { anchorsIn, slugify, type Doc } from "./doc";

const words = {
  en: { taken: "Another element here already uses this anchor. Choose another name.", bad: "Start with a letter, then use small letters, digits and hyphens." },
  fr: { taken: "Un autre élément utilise déjà cette ancre ici. Choisissez un autre nom.", bad: "Commencez par une lettre, puis utilisez des minuscules, des chiffres et des tirets." },
};

/** An anchor names one element of its page. A name that cannot be stored stays
 * in the field, so it never stops the page from drawing or saving. */
export function AnchorField({ doc, path, value, onChange }: { doc: Doc; path: string; value: string; onChange: (value: string) => void }) {
  const { text, locale } = useText();
  const id = useId();
  const [draft, setDraft] = useState<string>();
  const taken = anchorsIn(doc, path, path);
  const fault = (name: string) => !name ? "" : !/^[a-z][a-z0-9-]{0,59}$/.test(name) ? words[locale].bad : taken.has(name) ? words[locale].taken : "";
  const shown = draft ?? value, problem = fault(shown);
  const take = (typed: string) => {
    const name = typed.trim();
    if (fault(name)) { setDraft(typed); return; }
    setDraft(undefined);
    if (name !== value) onChange(name);
  };
  return <div className="field compact">
    <label htmlFor="f-anchor">{text("inspector.anchor")}</label>
    <input id="f-anchor" value={shown} aria-invalid={!!problem || undefined} aria-describedby={problem ? id : undefined}
      onChange={event => take(event.target.value)}
      onBlur={() => { if (draft !== undefined) take(slugify(draft)); }} />
    {problem ? <p id={id} role="alert" className="error small">{problem}</p> :
      value && <p className="muted small">{text("inspector.anchorHelp", { anchor: `#${value}` })}</p>}
  </div>;
}
