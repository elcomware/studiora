export function adaptiveGridText(locale: string) {
  return locale === "fr" ? {
    title: "Grille adaptative",
    hint: "Ajuste les cartes à l’espace disponible.",
    width: "Largeur minimale des cartes (px)",
    apply: "Appliquer la largeur minimale",
    count: "Colonnes dans cet aperçu :",
  } : {
    title: "Adaptive grid",
    hint: "Fits cards to the available space.",
    width: "Minimum card width (px)",
    apply: "Apply minimum width",
    count: "Columns in this preview:",
  };
}
