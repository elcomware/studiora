import type { InterfaceLocale } from "../i18n/messages";

// The catalogue describes its starters in English. Known ones are shown in
// French here; a starter without an entry keeps its catalogue text.
const french = new Map(Object.entries({
  blank: { name: "Page vierge", description: "Un en-tête, un pied de page et une page d’accueil vide. Le reste est à vous." },
  simple: { name: "Petite entreprise", description: "Un menu, une page d’accueil avec bannière, des pages À propos et Contact, et un pied de page." },
  agency: { name: "Agence", description: "Une agence de conseil : services, méthode de travail et page de contact avec barre latérale." },
  portfolio: { name: "Portfolio", description: "Un studio de design : diaporama de projets, profil et page de contact." },
  restaurant: { name: "Restaurant", description: "Un restaurant de quartier : logo, carte de saison, horaires et page de contact." },
  "wp-block-plugin": { name: "Extension de bloc", description: "Une extension WordPress avec un bloc rendu côté serveur, prête à modifier. Aucune compilation." },
}));

export const starterCopy = <T extends { id: string; name: string; description: string }>(locale: InterfaceLocale, item: T): T =>
  locale === "fr" ? { ...item, ...french.get(item.id) } : item;
