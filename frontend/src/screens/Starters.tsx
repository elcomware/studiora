import { useEffect, useRef, useState } from "react";
import type { StarterInfo } from "../api";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "../studio/icons";
import { StarterCover } from "./StarterCover";
import { PlanBadge } from "./paidStarters";
import { StarterPreview } from "./StarterPreview";
import { starterFacts } from "./starterCopy";
import { useStarters } from "./useStarters";
import "./starters.css";

const copy = {
  en: {
    kicker: "LIBRARY", title: "Starters", intro: "Complete websites to begin from. Every page stays editable.",
    find: "Find starters", none: "No starters match that search.", preview: "Selected starter",
    loadError: "Couldn’t load the starters.", complete: "Complete websites",
    bare: "Blank and bare", bareIntro: "Little or no design. For when you want to make every decision yourself.",
  },
  fr: {
    kicker: "BIBLIOTHÈQUE", title: "Modèles", intro: "Des sites complets pour commencer. Chaque page reste modifiable.",
    find: "Rechercher un modèle", none: "Aucun modèle ne correspond à cette recherche.", preview: "Modèle sélectionné",
    loadError: "Impossible de charger les modèles.", complete: "Sites complets",
    bare: "Vierge et bases simples", bareIntro: "Peu ou pas de mise en forme, pour tout décider vous-même.",
  },
};

export default function Starters({ onStart }: { onStart: (starter: string) => void }) {
  const { locale, text } = useText();
  const words = copy[locale];
  const { starters, bare, failed, retry } = useStarters();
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
  const matching = (items: StarterInfo[] = []) => items.filter((item) => !match ||
    `${item.name} ${item.category ?? ""} ${item.description} ${starterFacts(locale, item)}`.toLocaleLowerCase(locale).includes(match));
  const groups = [
    { id: "complete", title: words.complete, intro: "", items: matching(starters) },
    { id: "bare", title: words.bare, intro: words.bareIntro, items: matching(bare) },
  ].filter((group) => group.items.length);
  const shown = groups.flatMap((group) => group.items);
  const current = shown.find((item) => item.id === selected) ?? shown[0];

  return <section className="desk-starters" aria-labelledby="desk-starters-title">
    <header className="desk-projects-header">
      <span className="desk-kicker">{words.kicker}</span>
      <h1 id="desk-starters-title">{words.title}</h1>
      <p>{words.intro}</p>
      {!!(starters?.length || bare?.length) && <label className="desk-filter">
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
        <div className="starter-groups">
          {groups.map((group) => <section key={group.id} aria-labelledby={`starters-${group.id}`}>
            <h2 id={`starters-${group.id}`}>{group.title}</h2>
            {group.intro && <p className="muted">{group.intro}</p>}
            <ul className="desk-card-grid desk-library-list">
              {group.items.map((item) => <li key={item.id}>
                <button type="button" className="desk-starter-card" aria-pressed={item.id === current.id} onClick={() => setSelected(item.id)}>
                  <span className="starter-picture" aria-hidden="true"><StarterCover starter={item} /></span>
                  <span className="desk-starter-copy">
                    {item.category && <small className="desk-kicker">{item.category}</small>}
                    <strong>{item.name}</strong>
                    <small>{starterFacts(locale, item)}</small>
                  </span>
                  <PlanBadge starter={item} />
                </button>
              </li>)}
            </ul>
          </section>)}
        </div>
        <div className="desk-project-details desk-starter-details" role="region" tabIndex={-1} ref={details} aria-label={words.preview}>
          <StarterPreview key={current.id} starter={current} heading="h2" onUse={() => onStart(current.id)} />
        </div>
      </div>}
  </section>;
}
