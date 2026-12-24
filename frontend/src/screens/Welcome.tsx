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
    recent: "Recently opened", all: "See all projects", resume: (name: string) => `Continue ${name}`, preview: "Preview", previewHint: "The home page you start from.", use: "Use this layout",
    empty: "Projects you open will appear here.", allLayouts: (count: string) => `See all ${count} layouts`,
    loadError: "Couldn’t load starting layouts.", opening: "Opening…",
  },
  fr: {
    desk: "ESPACE DE CRÉATION WEB", title: "Bienvenue dans Studiora",
    intro: "Reprenez un projet ou personnalisez un modèle prêt à l’emploi.",
    layouts: "Partir d’un modèle", subtitle: "Des modèles modifiables pour vos projets.",
    recent: "Ouverts récemment", all: "Voir tous les projets", resume: (name: string) => `Reprendre ${name}`, preview: "Aperçu", previewHint: "La page d’accueil dont vous partez.", use: "Utiliser ce modèle",
    empty: "Les projets que vous ouvrez s’afficheront ici.", allLayouts: (count: string) => `Voir les ${count} modèles`,
    loadError: "Impossible de charger les modèles.", opening: "Ouverture…",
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
  const [selected, setSelected] = useState("");
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState("");
  const last = recent[0];
  const layouts = starters?.map((item) => starterCopy(locale, item)) ?? [];
  const layout = layouts.find((item) => item.id === selected) ?? layouts[0];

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
        {last && <button type="button" title={last.dir} onClick={() => void resume()} disabled={opening}>
          <span>{opening ? words.opening : words.resume(last.name)}</span><Icon name="forward" size={16} />
        </button>}
        {error && <p className="banner error" role="alert">{error}</p>}
      </div>
      <div className="launcher-showcase" aria-hidden="true">
        {["portfolio", "agency", "restaurant"].map((id) => <div className="launcher-window" key={id}><StarterCover id={id} /></div>)}
      </div>
    </header>
    <div className="launcher-begin">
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
            {(allLayouts ? layouts : layouts.slice(0, 4)).map(({ id, name }) =>
              <button type="button" className="launcher-starter" key={id} aria-pressed={id === layout?.id} onClick={() => setSelected(id)}>
                <span className="launcher-starter-preview" aria-hidden="true"><StarterCover id={id} /></span>
                <strong>{name}</strong>
              </button>)}
          </div>}
      </section>
      {layout && <section className="launcher-preview" aria-labelledby="launcher-preview-title">
        <div className="desk-section-title">
          <div><h2 id="launcher-preview-title">{words.preview}</h2><p>{words.previewHint}</p></div>
        </div>
        <div className="launcher-preview-card">
          <div className="launcher-starter-preview" aria-hidden="true"><StarterCover key={layout.id} id={layout.id} large /></div>
          <div className="launcher-preview-copy">
            <div><h3>{layout.name}</h3><p>{layout.description}</p></div>
            <button type="button" className="primary" onClick={() => onStart(layout.id)}>{words.use}</button>
          </div>
        </div>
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
