import type { StarterInfo } from "../api";
import { useText } from "../i18n/InterfaceLanguage";
import { StarterCover } from "./StarterCover";
import { starterFacts } from "./starterCopy";

/** The selected starter at a readable size, with the action that uses it. */
export function StarterPreview({ starter, heading: Heading, onUse }: { starter: StarterInfo; heading: "h2" | "h3"; onUse: () => void }) {
  const { locale } = useText();
  return <div className="starter-preview">
    <div className="starter-picture" aria-hidden="true"><StarterCover key={starter.id} starter={starter} large /></div>
    <div className="starter-preview-copy">
      <div>
        <Heading>{starter.name}</Heading>
        <p className="starter-facts">{starterFacts(locale, starter)}</p>
        <p>{starter.description}</p>
      </div>
      <button type="button" className="primary" onClick={onUse}>{locale === "fr" ? "Utiliser ce modèle" : "Use this starter"}</button>
    </div>
  </div>;
}
