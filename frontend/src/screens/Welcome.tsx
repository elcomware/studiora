import { useState } from "react";
import { errorMessage, type RecentEntry, type StarterInfo } from "../api";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "../studio/icons";
import { StarterCover } from "./StarterCover";
import { PlanBadge } from "./paidStarters";
import { StarterPreview } from "./StarterPreview";
import { useStarters } from "./useStarters";

const copy = {
  en: {
    desk: "WEBSITE WORKSPACE", title: "Welcome to Studiora",
    intro: "Pick up a project, or begin with a complete website and make it your own.",
    starters: "Choose a starter", subtitle: "Complete websites. Every page stays editable.",
    resume: (name: string) => `Continue ${name}`, preview: "Preview", previewHint: "Look through some of its pages.",
    allStarters: (count: string) => `See all ${count} starters`,
    bare: "Or start with less:", loadError: "Couldn’t load the starters.", opening: "Opening…",
  },
  fr: {
    desk: "ESPACE DE CRÉATION WEB", title: "Bienvenue dans Studiora",
    intro: "Reprenez un projet, ou partez d’un site complet et faites-en le vôtre.",
    starters: "Choisir un modèle", subtitle: "Des sites complets, modifiables page par page.",
    resume: (name: string) => `Reprendre ${name}`, preview: "Aperçu", previewHint: "Parcourez quelques-unes de ses pages.",
    allStarters: (count: string) => `Voir les ${count} modèles`,
    bare: "Ou partez de presque rien :", loadError: "Impossible de charger les modèles.", opening: "Ouverture…",
  },
};

/** The three starters in the banner: premium ones when there are any, whether
 * or not they have been bought. The first of a longer list gives way to the
 * next ones, as the first of all is already in the preview below. */
function showcase(starters: StarterInfo[] = []) {
  const rest = (items: StarterInfo[]) => items.length > 3 ? items.slice(1) : items;
  return [...rest(starters.filter((item) => item.addOn)), ...rest(starters.filter((item) => !item.addOn))].slice(0, 3);
}

export default function Welcome({ onStart, onStarters, recent, onResume }: {
  onStart: (starter: string) => void;
  onStarters: () => void;
  recent: RecentEntry[];
  onResume: (dir: string) => Promise<void>;
}) {
  const { locale, text, number } = useText();
  const words = copy[locale];
  const { starters, bare, failed, retry } = useStarters();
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
        {showcase(starters).map((item) => <div className="launcher-window" key={item.id}><StarterCover starter={item} /></div>)}
      </div>
    </header>
    <div className="launcher-begin">
      <section className="launcher-starters" aria-labelledby="launcher-starters-title">
        <div className="desk-section-title">
          <div><h2 id="launcher-starters-title">{words.starters}</h2><p>{words.subtitle}</p></div>
          {!!starters?.length && <button type="button" className="link" onClick={onStarters}>{words.allStarters(number.format(starters.length + (bare?.length ?? 0)))}</button>}
        </div>
        {failed ? <p><span role="alert">{words.loadError}</span>{" "}
          <button type="button" className="link" onClick={retry}>{text("wizard.retry")}</button></p>
          : !starters ? <p className="muted">{text("project.loading")}</p>
          : <div className="launcher-starter-grid" data-many={starters.length > 4 || undefined}>
            {starters.slice(0, 9).map((item) =>
              <button type="button" className="launcher-starter" key={item.id} title={item.name} aria-pressed={item.id === starter?.id} onClick={() => setSelected(item.id)}>
                <span className="starter-picture" aria-hidden="true"><StarterCover starter={item} /></span>
                <strong>{item.name}</strong>
                <PlanBadge starter={item} />
              </button>)}
          </div>}
        {!!bare?.length && <p className="launcher-bare"><span>{words.bare}</span>
          {bare.map(({ id, name }) => <button type="button" key={id} onClick={() => onStart(id)}>{name}</button>)}</p>}
      </section>
      {starter && <section className="launcher-preview" aria-labelledby="launcher-preview-title">
        <div className="desk-section-title">
          <div><h2 id="launcher-preview-title">{words.preview}</h2><p>{words.previewHint}</p></div>
        </div>
        <StarterPreview starter={starter} heading="h3" onUse={() => onStart(starter.id)} />
      </section>}
    </div>
  </section>;
}
