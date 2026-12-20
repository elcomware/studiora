import { useEffect, useState } from "react";
import { Desktop, errorMessage, type RecentEntry, type StarterInfo } from "../api";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "../studio/icons";

const copy = {
  en: {
    desk: "WEBSITE WORKSPACE", title: "Welcome to Studiora",
    intro: "Pick up a project or start with a design you can make your own.",
    layouts: "Start with a layout", subtitle: "Editable starting points for real projects.",
    recent: "Recently opened", all: "See all projects", last: "Last opened project",
    empty: "Projects you open will appear here.", allLayouts: (count: string) => `See all ${count} layouts`,
    loadError: "Couldn’t load starting layouts.", opening: "Opening…",
    use: (name: string) => `Use ${name} starter`,
  },
  fr: {
    desk: "ESPACE DE CRÉATION WEB", title: "Bienvenue dans Studiora",
    intro: "Reprenez un projet ou personnalisez un modèle prêt à l’emploi.",
    layouts: "Partir d’un modèle", subtitle: "Des modèles modifiables pour vos projets.",
    recent: "Ouverts récemment", all: "Voir tous les projets", last: "Dernier projet ouvert",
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
    <div className="launcher-home-main">
      <header className="launcher-hero">
        <span className="desk-kicker">{words.desk}</span>
        <h1 id="launcher-title">{words.title}</h1>
        <p>{words.intro}</p>
        <div className="launcher-blueprint" aria-hidden="true"><i /><i /><i /><i /></div>
      </header>
      <section className="launcher-recent" aria-labelledby="launcher-recent-title">
        <div className="desk-section-title">
          <h2 id="launcher-recent-title">{words.recent}</h2>
          <button type="button" className="link" onClick={onBrowse}>{words.all}</button>
        </div>
        {recent.length ? <ul className="desk-recent-grid">
          {recent.slice(0, 3).map((item) => <li key={item.dir}>
            <button type="button" className="desk-project-link" onClick={() => onProject(item.dir)}>
              <span className="desk-project-mark" aria-hidden="true"><Icon name="page" size={19} /></span>
              <span><strong>{item.name}</strong>{Number.isFinite(Date.parse(item.openedAt)) &&
                <small>{date.format(new Date(item.openedAt))}</small>}</span>
            </button>
          </li>)}
        </ul> : <p className="desk-empty">{words.empty}</p>}
      </section>
      <section className="launcher-starters" aria-labelledby="launcher-starters-title">
        <div className="desk-section-title">
          <div><h2 id="launcher-starters-title">{words.layouts}</h2><p>{words.subtitle}</p></div>
          {!!starters && starters.length > 5 && <button type="button" className="link" aria-expanded={allLayouts}
            aria-controls="launcher-layouts" onClick={() => setAllLayouts((value) => !value)}>
            {allLayouts ? (locale === "fr" ? "Réduire" : "Show fewer") : words.allLayouts(number.format(starters.length))}
          </button>}
        </div>
        {failed ? <p><span role="alert">{words.loadError}</span>{" "}
          <button type="button" className="link" onClick={() => setRetries((value) => value + 1)}>{text("wizard.retry")}</button></p>
          : !starters ? <p className="muted">{text("project.loading")}</p>
          : <div id="launcher-layouts" className="launcher-starter-grid">
            {(allLayouts ? starters : starters.slice(0, 5)).map(({ id, name, description }) =>
              <article className="launcher-starter" key={id} aria-label={name}>
                <div className="launcher-starter-preview" aria-hidden="true">
                  <iframe src={`/starter-preview/${encodeURIComponent(id)}/`} title="" tabIndex={-1} sandbox="" loading="lazy" />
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
    {last && <aside className="launcher-last" aria-label={words.last}>
      <p className="desk-kicker">{words.last}</p>
      <div className="launcher-last-art" aria-hidden="true"><Icon name="page" size={45} /></div>
      <h2>{last.name}</h2>
      <p className="launcher-last-path" title={last.dir}>{last.dir.split(/[\\/]/).filter(Boolean).pop() ?? last.dir}</p>
      <button type="button" className="primary" onClick={() => void resume()} disabled={opening}>
        {opening ? words.opening : text("project.openStudio")}
      </button>
      {error && <p className="banner error" role="alert">{error}</p>}
    </aside>}
  </section>;
}
