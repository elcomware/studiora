import { useText } from "../i18n/InterfaceLanguage";
import type { Page } from "./doc";
import type { HeroExtras } from "./heroDestinations";
import "./hero-extras.css";

// Both insertion tools use the same local controls. This does not apply to
// existing layouts, and never changes the document before insertion.
export function HeroExtrasFields({ value, pages, disabled, onChange }: {
  value: HeroExtras; pages: Page[]; disabled?: boolean; onChange: (next: HeroExtras) => void;
}) {
  const { text } = useText();
  const available = !value.secondaryPage || pages.some(page => page.id === value.secondaryPage);
  return <details className="hero-extras">
    <summary>{text("sections.heroExtras")}</summary>
    <fieldset disabled={disabled} className="hero-extras-fields" aria-label={text("sections.heroExtras")}>
      <label>
        <span>{text("sections.heroBadge")}</span>
        <input type="text" value={value.badge ?? ""} maxLength={48}
          onChange={event => onChange({ ...value, badge: event.target.value })} />
      </label>
      <label>
        <span>{text("sections.heroSecondary")}</span>
        <select value={available ? value.secondaryPage ?? "" : ""}
          onChange={event => onChange({ ...value, secondaryPage: event.target.value })}>
          <option value="">{text("sections.heroNoSecondary")}</option>
          {pages.map(page => <option key={page.id} value={page.id}>{page.title}</option>)}
        </select>
      </label>
      {!available && <p className="hero-extras-warning" role="alert">
        {text("sections.heroSecondaryChanged")}{" "}
        <button type="button" onClick={() => onChange({ ...value, secondaryPage: "" })}>{text("sections.heroNoSecondary")}</button>
      </p>}
    </fieldset>
  </details>;
}
