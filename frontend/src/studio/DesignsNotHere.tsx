import { useText } from "../i18n/InterfaceLanguage";
import { designProduct, type Designs } from "./designPack";
import { PaidCard } from "./PaidCard";

const copy = {
  en: {
    heroes: ["Hero patterns", "Finished page openings with their own pictures and video, ready for your words."],
    sections: ["Finished sections", "Features, gallery, testimonials, pricing, team, logos, steps, articles, events and footer, ready to fill in."],
    kits: ["Section kits", "All the sections of a page, such as home, services or contact, added in one step."],
    free: "You can build the same yourself with the free tools. What you already have keeps working.", loading: "Loading…",
    failed: "The finished designs could not open. Your project is safe, and everything else keeps working.",
  },
  fr: {
    heroes: ["Compositions de bannière", "Des ouvertures de page terminées, avec leurs images et leur vidéo, prêtes pour vos textes."],
    sections: ["Sections terminées", "Atouts, galerie, témoignages, tarifs, équipe, logos, étapes, articles, événements et pied de page, prêts à remplir."],
    kits: ["Kits de sections", "Toutes les sections d’une page, comme l’accueil, les services ou le contact, ajoutées en une fois."],
    free: "Vous pouvez construire la même chose avec les outils gratuits. Ce que vous avez déjà continue de fonctionner.", loading: "Chargement…",
    failed: "Les sections terminées n’ont pas pu s’ouvrir. Votre projet est intact, et tout le reste fonctionne.",
  },
};

/** What stands in place of the finished designs when they are not here. */
export function DesignsNotHere({ what, state, onSeePlans }: {
  what: "heroes" | "sections" | "kits"; state: Exclude<Designs["state"], "ready">; onSeePlans: () => void;
}) {
  const { locale } = useText(), say = copy[locale];
  if (state === "failed") return <p className="banner error" role="alert">{say.failed}</p>;
  if (state !== "locked") return <p className="muted" role="status">{say.loading}</p>;
  return <PaidCard product={designProduct} title={say[what][0]} hint={say[what][1]} free={say.free} onSeePlans={onSeePlans} />;
}
