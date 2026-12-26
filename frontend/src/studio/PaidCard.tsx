import { useEffect, useState } from "react";
import { Desktop, type AddOnPlan } from "../api";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "./icons";
import "./designs-not-here.css";

const copy = {
  en: {
    plans: "Included in {plans}.", paid: "Part of the paid plans.", soon: "Not on sale yet.",
    ended: "Your paid year has ended. Renew it and everything opens again.", see: "See plans or enter a key",
  },
  fr: {
    plans: "Inclus dans {plans}.", paid: "Fait partie des formules payantes.", soon: "Pas encore en vente.",
    ended: "Votre année payée est terminée. Renouvelez-la et tout se rouvre.", see: "Voir les formules ou saisir une clé",
  },
};

/** What stands in place of something a plan adds: what it is, which plans hold
 * it, and the way to the plans. */
export function PaidCard({ product, title, hint, free, titled, onSeePlans }: {
  product: string; title: string; hint: string; free: string;
  /** The dialog around it already says the title. */
  titled?: boolean;
  onSeePlans: () => void;
}) {
  const { locale } = useText(), say = copy[locale];
  const [onSale, setOnSale] = useState<boolean | null>(null);
  const [ended, setEnded] = useState(false);
  const [plans, setPlans] = useState<AddOnPlan[]>([]);
  useEffect(() => {
    let left = false;
    void Desktop.AddOns().then(async ({ available, online, licences }) => {
      if (!left) { setOnSale(available); setEnded(!!licences?.some(({ notice }) => notice === "ended")); }
      const offer = online ? await Desktop.AddOnOffer() : null;
      if (!left) setPlans((offer?.plans ?? []).filter(({ products }) => products?.some((name) => name === product || name === "pro")));
    }).catch(() => undefined);
    return () => { left = true; };
  }, [product]);
  const titles = plans.map(({ title }) => title), last = titles.pop();
  const names = titles.length ? `${titles.join(", ")} ${locale === "fr" ? "et" : "and"} ${last}` : last;
  return <section className="designs-not-here" aria-label={title}>
    <span className="designs-not-here-mark"><Icon name="lock" size={18} /></span>
    {!titled && <h3>{title}</h3>}
    <p>{hint}</p>
    {ended && <p><strong>{say.ended}</strong></p>}
    <p>{onSale === false ? say.soon : names ? say.plans.replace("{plans}", names) : say.paid}</p>
    {onSale && <button type="button" className="primary" onClick={onSeePlans}>{say.see}</button>}
    <p className="muted small">{free}</p>
  </section>;
}
