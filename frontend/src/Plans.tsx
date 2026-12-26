import type { AddOnOffer, AddOnPlan } from "./api";
import { useText } from "./i18n/InterfaceLanguage";
import { isWhole } from "./studio/planWords";
import "./plans.css";

const copy = {
  en: {
    lead: "Start from a finished website, not an empty page",
    under: "Pick a design, put in your own words and pictures, and publish. Studiora itself stays free.",
    reasons: [
      ["Ready sooner", "Complete pages, menus and forms are already there. You only make them yours."],
      ["Looks professional", "Every colour, space and picture already fits together, on phones too."],
      ["Yours to keep", "The websites you export keep working, even if you stop paying."],
    ],
    more: "Go further", moreHint: "The unused part of your plan comes off the new price. Enter your key when you pay.",
    year: "{price} a year", month: "That is {price} a month, paid once a year",
    oneComputer: "Use it on 1 computer", computers: "Use it on {n} computers",
    best: "Recommended", choose: "Get {plan}", alone: "Need just one thing?", get: "Get it",
    pay: "You pay safely on the shop’s page, and your key arrives by email.", refund: "Not happy? Ask for your money back within {n} days.",
    off: "{percent} off with your plan.", then: "Usually {price} a year.", first: "For the first year, then {price} a year.",
    pictures: "The pictures in the premium websites were made with AI.",
  },
  fr: {
    lead: "Partez d’un site terminé, pas d’une page vide",
    under: "Choisissez un design, mettez vos textes et vos images, et publiez. Studiora reste gratuit.",
    reasons: [
      ["Prêt plus vite", "Les pages, les menus et les formulaires sont déjà là. Il ne reste qu’à les adapter."],
      ["L’air professionnel", "Les couleurs, les espaces et les images vont déjà ensemble, sur téléphone aussi."],
      ["À vous pour de bon", "Les sites que vous exportez continuent de fonctionner, même si vous arrêtez de payer."],
    ],
    more: "Allez plus loin", moreHint: "La part non utilisée de votre formule est déduite du nouveau prix. Saisissez votre clé au paiement.",
    year: "{price} par an", month: "Soit {price} par mois, payé une fois par an",
    oneComputer: "Utilisable sur 1 ordinateur", computers: "Utilisable sur {n} ordinateurs",
    best: "Conseillée", choose: "Obtenir {plan}", alone: "Besoin d’une seule chose ?", get: "Obtenir",
    pay: "Vous payez en sécurité sur la page de la boutique, et votre clé arrive par e-mail.", refund: "Pas satisfait ? Demandez un remboursement sous {n} jours.",
    off: "{percent} de réduction avec votre formule.", then: "Prix habituel : {price} par an.", first: "La première année, puis {price} par an.",
    pictures: "Les images des sites premium ont été créées avec une IA.",
  },
};

// A picture that does not arrive leaves no gap: the words say it all.
const hide = (event: { currentTarget: HTMLElement }) => { event.currentTarget.hidden = true; };

/** What can be bought, told by what it brings. Prices, names and lines are the shop's. */
export function Plans({ offer, owned, busy, onBuy }: { offer: AddOnOffer; owned: string[]; busy: boolean; onBuy: (plan: AddOnPlan) => void }) {
  const { locale } = useText(), say = copy[locale];
  const plans = (offer.plans ?? []).filter((plan) => !owned.includes("pro") && !(plan.products?.length && plan.products.every((product) => owned.includes(product))));
  if (!plans.length) return null;
  const whole = plans.filter(isWhole);
  const alone = plans.filter((plan) => !whole.includes(plan));
  const money = (price: number) => new Intl.NumberFormat(locale, { style: "currency", currency: offer.currency }).format(price);
  // What a buyer of another plan saves here, in the shop's own numbers.
  const saving = ({ price, usual, firstYear }: AddOnPlan) => usual && usual > price ? <span className="plans-off">
    <b>{say.off.replace("{percent}", new Intl.NumberFormat(locale, { style: "percent" }).format(1 - price / usual))}</b> {(firstYear ? say.first : say.then).replace("{price}", money(usual))}</span> : null;
  const places = (plan: AddOnPlan) => plan.computers && (plan.computers === 1 ? say.oneComputer : say.computers.replace("{n}", String(plan.computers)));
  const covers = [...new Set(plans.flatMap((plan) => plan.pictures ?? []))];
  return <section className="plans" aria-label={owned.length ? say.more : say.lead}>
    {owned.length ? <header className="plans-more"><h3>{say.more}</h3><p>{say.moreHint}</p></header> : <>
      <header className="plans-lead">
        <div><h3>{say.lead}</h3><p>{say.under}</p></div>
        {covers.length > 0 && <div className="plans-covers" aria-hidden="true">{covers.slice(0, 3).map((address) => <img key={address} src={address} alt="" onError={hide} />)}</div>}
      </header>
      <ul className="plans-reasons">{say.reasons.map(([title, words]) => <li key={title}><strong>{title}</strong><span>{words}</span></li>)}</ul>
    </>}
    {whole.length > 0 && <ul className="plans-cards">
      {whole.map((plan) => <li key={plan.id} data-featured={plan.featured || undefined}>
        {plan.featured && <em>{say.best}</em>}
        <h4>{plan.title}</h4>
        {plan.description && <p>{plan.description}</p>}
        <p className="plans-price"><strong>{money(plan.price)}</strong> <span>{say.year.replace("{price}", "").trim()}</span></p>
        {saving(plan)}
        <small>{say.month.replace("{price}", money(plan.price / 12))}</small>
        <button type="button" className={plan.featured ? "primary" : undefined} disabled={busy} onClick={() => onBuy(plan)}>{say.choose.replace("{plan}", () => plan.title)}</button>
        <ul>
          {plan.features?.map((line, index) => <li key={index}>{line.value ? `${line.title}: ${line.value}` : line.title}</li>)}
          {places(plan) && <li>{places(plan)}</li>}
        </ul>
      </li>)}
    </ul>}
    {alone.length > 0 && <>
      <h3>{say.alone}</h3>
      <ul className="plans-alone">
        {alone.map((plan) => <li key={plan.id}>
          {plan.pictures?.[0] && <img src={plan.pictures[0]} alt="" onError={hide} />}
          <div><strong>{plan.title}</strong>{plan.description && <span>{plan.description}</span>}{saving(plan)}</div>
          <button type="button" disabled={busy} aria-label={`${say.get} · ${say.year.replace("{price}", money(plan.price))}, ${plan.title}`} onClick={() => onBuy(plan)}>{say.get} · {money(plan.price)}</button>
        </li>)}
      </ul>
    </>}
    <p className="plans-notes">{[say.pay, offer.refundDays ? say.refund.replace("{n}", String(offer.refundDays)) : "", covers.length ? say.pictures : ""].filter(Boolean).join(" ")}</p>
  </section>;
}
