import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "../studio/icons";
import "./launcher-welcome.css";

const copy = {
  en: {
    title: "Start building",
    intro: "Create a website, theme or plugin. For a website, begin with a blank canvas or use a ready-made layout below.",
    layouts: "Start with a layout",
    agency: ["Agency", "Services and selected work"],
    portfolio: ["Portfolio", "Projects and a personal introduction"],
    restaurant: ["Restaurant", "Menu, opening hours and contact"],
    use: (name: string) => `Use ${name} starter`,
  },
  fr: {
    title: "Créer un projet",
    intro: "Créez un site, un thème ou une extension. Pour un site, partez d’une page blanche ou choisissez un modèle ci-dessous.",
    layouts: "Partir d’un modèle",
    agency: ["Agence", "Services et réalisations"],
    portfolio: ["Portfolio", "Projets et présentation personnelle"],
    restaurant: ["Restaurant", "Carte, horaires et contact"],
    use: (name: string) => `Utiliser le modèle ${name}`,
  },
};

export default function Welcome({ onStart }: { onStart: (starter: string) => void }) {
  const { locale } = useText();
  const words = copy[locale];
  return (
    <section className="launcher-welcome" aria-labelledby="launcher-title">
      <header>
        <h1 id="launcher-title">{words.title}</h1>
        <p>{words.intro}</p>
      </header>
      <section className="launcher-starters" aria-labelledby="launcher-starters-title">
        <h2 id="launcher-starters-title">{words.layouts}</h2>
        <div className="launcher-starter-grid">
          {(["agency", "portfolio", "restaurant"] as const).map(id => {
            const [name, detail] = words[id];
            return <article className="launcher-starter" key={id} aria-label={name}>
              <div className="launcher-starter-preview" aria-hidden="true">
                <iframe src={`/starter-preview/${id}/`} title="" tabIndex={-1} sandbox="" />
              </div>
              <div className="launcher-starter-copy">
                <button type="button" aria-label={words.use(name)} onClick={() => onStart(id)}>
                  <span>{name}</span><Icon name="forward" size={16} />
                </button>
                <p>{detail}</p>
              </div>
            </article>;
          })}
        </div>
      </section>
    </section>
  );
}
