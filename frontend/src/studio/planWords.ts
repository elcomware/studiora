import type { AddOnOffer, AddOnPlan } from "../api";
import type { InterfaceLocale } from "../i18n/messages";

// Which plans open something, in the shop's own names and prices.

const holds = (products: string[] | null | undefined, product: string) => !!products?.some((name) => name === product || name === "pro");
/** A plan for everybody holds the tools; the others sell one thing. */
export const isWhole = ({ products }: AddOnPlan) => holds(products, "tools");

/** The shop may call a plan "Studiora Mini". Inside Studiora, "Mini" says it. */
export const planName = ({ title }: AddOnPlan) => title.replace(/^Studiora\s+(?=\S)/, "");

export function plansWith(offer: AddOnOffer | undefined, product: string) {
  const plans = (offer?.plans ?? []).filter((plan) => holds(plan.products, product)).sort((a, b) => a.price - b.price);
  return { whole: plans.filter(isWhole), alone: plans.find((plan) => !isWhole(plan)) };
}

const copy = {
  en: { whole: "Only available with {plans}.", both: "Only available with {plans}, or on its own for {price} a year.", alone: "Sold on its own for {price} a year.", or: "or" },
  fr: { whole: "Disponible uniquement avec {plans}.", both: "Disponible uniquement avec {plans}, ou seul pour {price} par an.", alone: "Vendu seul pour {price} par an.", or: "ou" },
};

/** "Only available with Mini or Ultimate.", or "" when the shop has not answered. */
export function planWords(locale: InterfaceLocale, offer: AddOnOffer | undefined, product: string): string {
  const say = copy[locale], { whole, alone } = plansWith(offer, product);
  const titles = whole.map(planName), last = titles.pop();
  const plans = titles.length ? `${titles.join(", ")} ${say.or} ${last}` : last ?? "";
  const price = offer && alone ? new Intl.NumberFormat(locale, { style: "currency", currency: offer.currency }).format(alone.price) : "";
  return (plans ? price ? say.both : say.whole : price ? say.alone : "").replace("{plans}", () => plans).replace("{price}", () => price);
}
