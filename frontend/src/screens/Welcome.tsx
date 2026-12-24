import { useEffect, useState } from "react";
import { Desktop, errorMessage, type RecentEntry, type StarterInfo } from "../api";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "../studio/icons";
import { ProjectCover } from "./ProjectCover";
import { StarterCover } from "./StarterCover";
import { starterCopy } from "./starterCopy";

const copy = {
  en: {
    desk: "WEBSITE WORKSPACE", title: "Welcome to Studiora",
    intro: "Pick up a project or start with a design you can make your own.",
    layouts: "Start with a layout", subtitle: "Editable starting points for real projects.",
    recent: "Recently opened", all: "See all projects", last: "Last opened project", lastHint: "Carry on where you left off.",
    empty: "Projects you open will appear here.", allLayouts: (count: string) => `See all ${count} layouts`,
    loadError: "Couldn’t load starting layouts.", opening: "Opening…",
    use: (name: string) => `Use ${name} starter`,
  },
  fr: {
    desk: "ESPACE DE CRÉATION WEB", title: "Bienvenue dans Studiora",
    intro: "Reprenez un projet ou personnalisez un modèle prêt à l’emploi.",
    layouts: "Partir d’un modèle", subtitle: "Des modèles modifiables pour vos projets.",
    recent: "Ouverts récemment", all: "Voir tous les projets", last: "Dernier projet ouvert", lastHint: "Continuez votre travail en cours.",
    empty: "Les projets que vous ouvrez s’afficheront ici.", allLayouts: (count: string) => `Voir les ${count} modèles`,
    loadError: "Impossible de charger les modèles.", opening: "Ouverture…",
    use: (name: string) => `Utiliser le modèle ${name}`,
  },
};

export default function Welcome({ onStart, recent, onProject, onBrowse, onResume }: {
  onStart: (starter: string) => void;
  recent: RecentEntry[];
  onProject: (dir: string) => void;
  onBrowse: () => void;
  onResume: (dir: string) => Promise<void>;
}) {
  const { locale, text, date, number } = useText();
  const words = copy[locale];
  const [starters, setStarters] = useState<StarterInfo[]>();
  const [failed, setFailed] = useState(false);
  const [retries, setRetries] = useState(0);
  const [allLayouts, setAllLayouts] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState("");
  const last = recent[0];

  useEffect(() => {
    let active = true;
    setFailed(false);
    Desktop.Starters().then((catalog) => {
      if (active) setStarters((catalog ?? []).filter((item) => item.id !== "blank" && item.kinds?.some((kind) => kind === "site") && !item.targets?.length));
    }, () => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [retries]);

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
      </div>
      <div className="launcher-showcase" aria-hidden="true">
        {["portfolio", "agency", "restaurant"].map((id) => <div className="launcher-window" key={id}><StarterCover id={id} /></div>)}
      </div>
    </header>
    <div className="launcher-begin">
      {last && <section className="launcher-last" aria-labelledby="launcher-last-title">
        <div className="desk-section-title">
          <div><h2 id="launcher-last-title">{words.last}</h2><p>{words.lastHint}</p></div>
        </div>
        <div className="launcher-last-card">
          <ProjectCover key={last.dir} dir={last.dir} />
          <div className="launcher-last-copy">
            <div>
              <h3>{last.name}</h3>
              <p title={last.dir}>{last.dir.split(/[\\/]/).filter(Boolean).pop() ?? last.dir}</p>
            </div>
            <button type="button" className="primary" onClick={() => void resume()} disabled={opening}>
              {opening ? words.opening : text("project.openStudio")}
            </button>
            {error && <p className="banner error" role="alert">{error}</p>}
          </div>
        </div>
      </section>}
      <section className="launcher-starters" aria-labelledby="launcher-starters-title">
        <div className="desk-section-title">
          <div><h2 id="launcher-starters-title">{words.layouts}</h2><p>{words.subtitle}</p></div>
          {!!starters && starters.length > 4 && <button type="button" className="link" aria-expanded={allLayouts}
            aria-controls="launcher-layouts" onClick={() => setAllLayouts((value) => !value)}>
            {allLayouts ? (locale === "fr" ? "Réduire" : "Show fewer") : words.allLayouts(number.format(starters.length))}
          </button>}
        </div>
        {failed ? <p><span role="alert">{words.loadError}</span>{" "}
          <button type="button" className="link" onClick={() => setRetries((value) => value + 1)}>{text("wizard.retry")}</button></p>
          : !starters ? <p className="muted">{text("project.loading")}</p>
          : <div id="launcher-layouts" className="launcher-starter-grid">
            {(allLayouts ? starters : starters.slice(0, 4)).map((item) => starterCopy(locale, item)).map(({ id, name, description }) =>
              <article className="launcher-starter" key={id} aria-label={name}>
                <div className="launcher-starter-preview" aria-hidden="true">
                  <StarterCover id={id} />
                </div>
                <div className="launcher-starter-copy">
                  <button type="button" aria-label={words.use(name)} onClick={() => onStart(id)}>
                    <span>{name}</span><Icon name="forward" size={16} />
                  </button>
                  <p>{description}</p>
                </div>
              </article>)}
          </div>}
      </section>
    </div>
    <section className="launcher-recent" aria-labelledby="launcher-recent-title">
      <div className="desk-section-title">
        <h2 id="launcher-recent-title">{words.recent}</h2>
        <button type="button" className="link" onClick={onBrowse}>{words.all}</button>
      </div>
      {recent.length ? <ul className="desk-card-grid">
        {recent.slice(0, 4).map((item) => <li key={item.dir}>
          <button type="button" className="desk-project-card" onClick={() => onProject(item.dir)}>
            <ProjectCover dir={item.dir} />
            <span className="desk-project-copy"><strong>{item.name}</strong>{Number.isFinite(Date.parse(item.openedAt)) &&
              <small>{date.format(new Date(item.openedAt))}</small>}</span>
          </button>
        </li>)}
      </ul> : <p className="desk-empty">{words.empty}</p>}
    </section>
  </section>;
}
