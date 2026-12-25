import { useEffect, useRef, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "../studio/icons";
import { StarterCover } from "./StarterCover";
import { StarterPreview } from "./StarterPreview";
import { starterFacts } from "./starterCopy";
import { useStarters } from "./useStarters";

const copy = {
  en: {
    kicker: "LIBRARY", title: "Starters", intro: "Complete websites to begin from. Every page stays editable.",
    find: "Find starters", none: "No starters match that search.", preview: "Selected starter",
    loadError: "Couldn’t load the starters.",
  },
  fr: {
    kicker: "BIBLIOTHÈQUE", title: "Modèles", intro: "Des sites complets pour commencer. Chaque page reste modifiable.",
    find: "Rechercher un modèle", none: "Aucun modèle ne correspond à cette recherche.", preview: "Modèle sélectionné",
    loadError: "Impossible de charger les modèles.",
  },
};

export default function Starters({ onStart }: { onStart: (starter: string) => void }) {
  const { locale, text } = useText();
  const words = copy[locale];
  const { starters, failed, retry } = useStarters();
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState("");
  const details = useRef<HTMLDivElement>(null);

  // On a narrow window the preview is below the list, so go to it.
  useEffect(() => {
    if (!selected || !window.matchMedia("(max-width: 760px)").matches) return;
    details.current?.scrollIntoView({ block: "nearest" });
    details.current?.focus({ preventScroll: true });
  }, [selected]);

  const match = filter.trim().toLocaleLowerCase(locale);
  const shown = (starters ?? []).filter((item) => !match ||
    `${item.name} ${item.category ?? ""} ${item.description} ${starterFacts(locale, item)}`.toLocaleLowerCase(locale).includes(match));
  const current = shown.find((item) => item.id === selected) ?? shown[0];

  return <section className="desk-starters" aria-labelledby="desk-starters-title">
    <header className="desk-projects-header">
      <span className="desk-kicker">{words.kicker}</span>
      <h1 id="desk-starters-title">{words.title}</h1>
      <p>{words.intro}</p>
      {!!starters?.length && <label className="desk-filter">
        <Icon name="search" size={17} />
        <input type="search" aria-label={words.find} placeholder={words.find}
          value={filter} onChange={(event) => setFilter(event.target.value)} />
      </label>}
    </header>
    {failed ? <p><span role="alert">{words.loadError}</span>{" "}
      <button type="button" className="link" onClick={retry}>{text("wizard.retry")}</button></p>
      : !starters ? <p role="status" className="muted">{text("project.loading")}</p>
      : !current ? <p className="desk-empty">{words.none}</p>
      : <div className="desk-library-grid">
        <ul className="desk-card-grid desk-library-list">
          {shown.map((item) => <li key={item.id}>
            <button type="button" className="desk-starter-card" aria-pressed={item.id === current.id} onClick={() => setSelected(item.id)}>
              <span className="starter-picture" aria-hidden="true"><StarterCover id={item.id} /></span>
              <span className="desk-starter-copy">
                {item.category && <small className="desk-kicker">{item.category}</small>}
                <strong>{item.name}</strong>
                <small>{starterFacts(locale, item)}</small>
              </span>
            </button>
          </li>)}
        </ul>
        <div className="desk-project-details desk-starter-details" role="region" tabIndex={-1} ref={details} aria-label={words.preview}>
          <StarterPreview starter={current} heading="h2" onUse={() => onStart(current.id)} />
        </div>
      </div>}
  </section>;
}
