// French for each destination and the report lines most sites meet. The exporters write their
// notes in English; exportFrench.test.ts keeps each key equal to its source.
export const exportFrench: Record<string, string> = {
  "Install the theme, then import your pages. They stay editable in the WordPress editor.":
    "Installez le thème, puis importez vos pages. Elles restent modifiables dans l’éditeur WordPress.",
  "A finished website in plain HTML and CSS. Upload it to any web hosting; it needs no CMS.":
    "Un site terminé en HTML et CSS. Déposez-le sur n’importe quel hébergement web, sans CMS.",
  "The WordPress export plus shop, product, cart and checkout layouts. Products, orders and shop settings stay in WooCommerce.":
    "L’export WordPress avec, en plus, les modèles de boutique, de produit, de panier et de paiement. Les produits, les commandes et les réglages restent dans WooCommerce.",
  "Theme only: the look of the site, with your colours, fonts and page regions, for Drupal 11. Pages and menus are not in it, so you make those in Drupal.":
    "Le thème seul : l’apparence du site, avec vos couleurs, vos polices et vos zones de page, pour Drupal 11. Les pages et les menus n’en font pas partie : créez-les dans Drupal.",
  "Visitors see the language set on the live site. Set the language in WordPress Settings → General → Site Language.":
    "Les visiteurs voient la langue du site en ligne. Choisissez-la dans WordPress : Réglages → Général → Langue du site.",
  "The live site's language sets the text direction. Choose a language with the intended direction in WordPress Settings → General.":
    "La langue du site en ligne détermine le sens du texte. Choisissez une langue adaptée dans WordPress : Réglages → Général.",
  "The adaptive card grid is an editable WordPress Grid Group. Older WordPress versions may leave empty tracks instead of expanding the remaining cards.":
    "La grille de cartes devient un groupe Grille modifiable dans WordPress. Les versions plus anciennes peuvent laisser des espaces vides au lieu d’élargir les dernières cartes.",
  "Details become editable core blocks inside native list items. In WordPress, the normal inserter cannot add another detail Group to those items; add new rich items in Studiora.":
    "Les détails sont modifiables dans les blocs de liste importés. Pour ajouter un nouvel élément enrichi, utilisez Studiora.",
  "Install WooCommerce and configure its shop, cart and checkout pages. Products, orders and store settings are not exported.":
    "Installez WooCommerce et configurez ses pages de boutique, de panier et de paiement. Les produits, les commandes et les réglages ne sont pas exportés.",
  "Install the theme on Drupal 11 and assign the site's existing menu and blocks to the theme's regions. This file does not install Drupal or import content.":
    "Installez le thème dans Drupal 11, puis placez le menu et les blocs du site dans les régions du thème. Ce fichier n’installe pas Drupal et n’importe aucun contenu.",
  "Drupal theme export does not install page content.": "L’export du thème Drupal n’installe pas le contenu des pages.",
  "Drupal uses its native block regions; the authored region content is not installed.":
    "Drupal utilise ses propres régions de blocs. Le contenu créé ici pour ces zones n’est pas installé.",
  "Drupal export uses its native page regions; the authored template is not itself installed.":
    "Drupal utilise ses propres régions de page. Le modèle créé ici n’est pas installé.",
  "Drupal theme export does not install this authored adaptive grid or its cards.":
    "L’export du thème Drupal n’installe pas cette grille ni ses cartes.",
  "The Drupal theme does not install this authored list item or its rich details.": "Le thème Drupal n’installe pas cet élément de liste ni ses détails.",
  "Visitors will see the language configured in Drupal. Set the site's language in Drupal after installing the theme.":
    "Les visiteurs voient la langue configurée dans Drupal. Choisissez-la dans Drupal après l’installation du thème.",
  "The design's browser tab icon is not activated by this theme. Set the favicon in Drupal's theme settings after installation.":
    "Le thème n’active pas l’icône de l’onglet du navigateur. Choisissez-la dans les réglages du thème Drupal après l’installation.",
  "The local WordPress preview shows each language on a page of its own, linked by the language switcher. It does not run Polylang.":
    "L’aperçu WordPress local montre chaque langue sur sa propre page, reliée par le sélecteur de langue. Il n’utilise pas Polylang.",
  "Each imported page shows its own language and reading direction. The language switcher links the versions of a page. Addresses such as /fr/ need Polylang and the explicit assignment step in the WordPress content bundle. Review destination navigation after import.":
    "Chaque page importée s’affiche dans sa langue et son sens de lecture. Le sélecteur de langue relie les versions d’une page. Les adresses comme /fr/ demandent Polylang et l’étape d’attribution décrite dans le fichier de contenu WordPress. Vérifiez la navigation après l’import.",
};

// Lines that carry a language's name or a number.
const patterns: [RegExp, string][] = [
  [/^(.+) is still being prepared, so visitors do not get it\. Turn it on in the language bar when it is ready\.$/,
    "$1 est encore en préparation : les visiteurs ne la voient pas. Activez-la dans la barre des langues quand elle est prête."],
  [/^(.+): texts not translated yet: (\d+)\. Visitors see the original words there\.$/,
    "Textes à traduire ($1) : $2. Les visiteurs y voient les mots d’origine."],
];

export function exportInFrench(message: string): string {
  const pattern = patterns.find(([source]) => source.test(message));
  return exportFrench[message] ?? (pattern ? message.replace(...pattern) : message);
}
