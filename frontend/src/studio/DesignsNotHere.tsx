import { useEffect, useState } from "react";
import { Desktop, type AddOnPlan } from "../api";
import { useText } from "../i18n/InterfaceLanguage";
import { designProduct, type Designs } from "./designPack";
import { Icon } from "./icons";
import "./designs-not-here.css";

const copy = {
  en: {
    heroes: ["Hero patterns", "Finished page openings with their own pictures and video, ready for your words."],
    sections: ["Finished sections", "Features, gallery, testimonials, pricing, team, logos, steps, articles, events and footer, ready to fill in."],
    kits: ["Section kits", "All the sections of a page, such as home, services or contact, added in one step."],
    plans: "Included in {plans}.", paid: "Part of the paid plans.", soon: "Not on sale yet.",
    free: "You can build the same yourself with the free tools. What you already have keeps working.",
    ended: "Your paid year has ended. They open again when you renew.",
    see: "See plans or enter a key", loading: "Loading…",
    failed: "The finished designs could not open. Your project is safe, and everything else keeps working.",
  },
  fr: {
    heroes: ["Compositions de bannière", "Des ouvertures de page terminées, avec leurs images et leur vidéo, prêtes pour vos textes."],
    sections: ["Sections terminées", "Atouts, galerie, témoignages, tarifs, équipe, logos, étapes, articles, événements et pied de page, prêts à remplir."],
    kits: ["Kits de sections", "Toutes les sections d’une page, comme l’accueil, les services ou le contact, ajoutées en une fois."],
    plans: "Inclus dans {plans}.", paid: "Fait partie des formules payantes.", soon: "Pas encore en vente.",
    free: "Vous pouvez construire la même chose avec les outils gratuits. Ce que vous avez déjà continue de fonctionner.",
    ended: "Votre année payée est terminée. Elles se rouvrent dès le renouvellement.",
    see: "Voir les formules ou saisir une clé", loading: "Chargement…",
    failed: "Les sections terminées n’ont pas pu s’ouvrir. Votre projet est intact, et tout le reste fonctionne.",
  },
};

/** What stands in place of the finished designs when they are not here: what
 * they are, which plans hold them, and the way to the plans. */
export function DesignsNotHere({ what, state, onSeePlans }: {
  what: "heroes" | "sections" | "kits"; state: Exclude<Designs["state"], "ready">; onSeePlans: () => void;
}) {
  const { locale } = useText(), say = copy[locale];
  const [onSale, setOnSale] = useState<boolean | null>(null);
  const [ended, setEnded] = useState(false);
  const [plans, setPlans] = useState<AddOnPlan[]>([]);
  useEffect(() => {
    if (state !== "locked") return;
    let left = false;
    void Desktop.AddOns().then(async ({ available, online, licences }) => {
      if (!left) { setOnSale(available); setEnded(!!licences?.some(({ notice }) => notice === "ended")); }
      const offer = online ? await Desktop.AddOnOffer() : null;
      if (!left) setPlans((offer?.plans ?? []).filter(({ products }) => products?.some((name) => name === designProduct || name === "pro")));
    }).catch(() => undefined);
    return () => { left = true; };
  }, [state]);
  if (state === "failed") return <p className="banner error" role="alert">{say.failed}</p>;
  if (state !== "locked") return <p className="muted" role="status">{say.loading}</p>;
  const titles = plans.map(({ title }) => title), last = titles.pop();
  const names = titles.length ? `${titles.join(", ")} ${locale === "fr" ? "et" : "and"} ${last}` : last;
  return <section className="designs-not-here" aria-label={say[what][0]}>
    <span className="designs-not-here-mark"><Icon name="lock" size={18} /></span>
    <h3>{say[what][0]}</h3>
    <p>{say[what][1]}</p>
    {ended && <p><strong>{say.ended}</strong></p>}
    <p>{onSale === false ? say.soon : names ? say.plans.replace("{plans}", names) : say.paid}</p>
    {onSale && <button type="button" className="primary" onClick={onSeePlans}>{say.see}</button>}
    <p className="muted small">{say.free}</p>
  </section>;
}
