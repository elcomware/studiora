import { useState } from "react";
import { errorMessage, type RecentEntry } from "../api";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "../studio/icons";
import { ProjectCover } from "./ProjectCover";
import { StarterCover } from "./StarterCover";
import { StarterPreview } from "./StarterPreview";
import { useStarters } from "./useStarters";

const copy = {
  en: {
    desk: "WEBSITE WORKSPACE", title: "Welcome to Studiora",
    intro: "Pick up a project, or begin with a complete website and make it your own.",
    starters: "Choose a starter", subtitle: "Complete websites. Every page stays editable.",
    recent: "Recently opened", all: "See all projects", resume: (name: string) => `Continue ${name}`, preview: "Preview", previewHint: "The home page you start from.",
    empty: "Projects you open will appear here.", allStarters: (count: string) => `See all ${count} starters`,
    loadError: "Couldn’t load the starters.", opening: "Opening…",
  },
  fr: {
    desk: "ESPACE DE CRÉATION WEB", title: "Bienvenue dans Studiora",
    intro: "Reprenez un projet, ou partez d’un site complet et faites-en le vôtre.",
    starters: "Choisir un modèle", subtitle: "Des sites complets, modifiables page par page.",
    recent: "Ouverts récemment", all: "Voir tous les projets", resume: (name: string) => `Reprendre ${name}`, preview: "Aperçu", previewHint: "La page d’accueil dont vous partez.",
    empty: "Les projets que vous ouvrez s’afficheront ici.", allStarters: (count: string) => `Voir les ${count} modèles`,
    loadError: "Impossible de charger les modèles.", opening: "Ouverture…",
  },
};

export default function Welcome({ onStart, onStarters, recent, onProject, onBrowse, onResume }: {
  onStart: (starter: string) => void;
  onStarters: () => void;
  recent: RecentEntry[];
  onProject: (dir: string) => void;
  onBrowse: () => void;
  onResume: (dir: string) => Promise<void>;
}) {
  const { locale, text, date, number } = useText();
  const words = copy[locale];
  const { starters, failed, retry } = useStarters();
  const [selected, setSelected] = useState("");
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState("");
  const last = recent[0];
  const starter = starters?.find((item) => item.id === selected) ?? starters?.[0];

  async function resume() {
    if (!last || opening) return;
    setOpening(true);
    setError("");
    try { await onResume(last.dir); }
    catch (reason) { setError(errorMessage(reason)); setOpening(false); }
  }

  return <section className="launcher-welcome" aria-labelledby="launcher-title">
    <header className="launcher-hero">
      <div className="launcher-hero-copy">
        <span className="desk-kicker">{words.desk}</span>
        <h1 id="launcher-title">{words.title}</h1>
        <p>{words.intro}</p>
        {last && <button type="button" title={last.dir} onClick={() => void resume()} disabled={opening}>
          <span>{opening ? words.opening : words.resume(last.name)}</span><Icon name="forward" size={16} />
        </button>}
        {error && <p className="banner error" role="alert">{error}</p>}
      </div>
      <div className="launcher-showcase" aria-hidden="true">
        {/* The first starter is already in the preview below. */}
        {(starters && starters.length > 3 ? starters.slice(1, 4) : starters ?? []).map(({ id }) => <div className="launcher-window" key={id}><StarterCover id={id} /></div>)}
      </div>
    </header>
    <div className="launcher-begin">
      <section className="launcher-starters" aria-labelledby="launcher-starters-title">
        <div className="desk-section-title">
          <div><h2 id="launcher-starters-title">{words.starters}</h2><p>{words.subtitle}</p></div>
          {!!starters?.length && <button type="button" className="link" onClick={onStarters}>{words.allStarters(number.format(starters.length))}</button>}
        </div>
        {failed ? <p><span role="alert">{words.loadError}</span>{" "}
          <button type="button" className="link" onClick={retry}>{text("wizard.retry")}</button></p>
          : !starters ? <p className="muted">{text("project.loading")}</p>
          : <div className="launcher-starter-grid" data-many={starters.length > 4 || undefined}>
            {starters.slice(0, 9).map(({ id, name }) =>
              <button type="button" className="launcher-starter" key={id} aria-pressed={id === starter?.id} onClick={() => setSelected(id)}>
                <span className="starter-picture" aria-hidden="true"><StarterCover id={id} /></span>
                <strong>{name}</strong>
              </button>)}
          </div>}
      </section>
      {starter && <section className="launcher-preview" aria-labelledby="launcher-preview-title">
        <div className="desk-section-title">
          <div><h2 id="launcher-preview-title">{words.preview}</h2><p>{words.previewHint}</p></div>
        </div>
        <StarterPreview starter={starter} heading="h3" onUse={() => onStart(starter.id)} />
      </section>}
    </div>
    <section className="launcher-recent" aria-labelledby="launcher-recent-title">
      <div className="desk-section-title">
        <h2 id="launcher-recent-title">{words.recent}</h2>
        <button type="button" className="link" onClick={onBrowse}>{words.all}</button>
      </div>
      {recent.length ? <ul className="launcher-recent-list">
        {recent.slice(0, 5).map((item) => <li key={item.dir}>
          <button type="button" onClick={() => onProject(item.dir)}>
            <ProjectCover dir={item.dir} />
            <strong>{item.name}</strong>
            <span title={item.dir}>{item.dir}</span>
            {Number.isFinite(Date.parse(item.openedAt)) && <time dateTime={item.openedAt}>{date.format(new Date(item.openedAt))}</time>}
          </button>
        </li>)}
      </ul> : <p className="desk-empty">{words.empty}</p>}
    </section>
  </section>;
}
