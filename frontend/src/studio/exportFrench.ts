// French for each destination and the report lines most sites meet. The exporters write their
// notes in English; exportFrench.test.ts keeps each key equal to its source.
export const exportFrench: Record<string, string> = {
  "Install the theme, then import your pages. They stay editable in the WordPress editor.":
    "Installez le thème, puis importez vos pages. Elles restent modifiables dans l’éditeur WordPress.",
  "A finished website in plain HTML and CSS. Upload it to any web hosting; it needs no CMS.":
    "Un site terminé en HTML et CSS. Déposez-le sur n’importe quel hébergement web, sans CMS.",
  "The WordPress export plus shop, product, cart and checkout layouts. Products, orders and shop settings stay in WooCommerce.":
    "L’export WordPress avec, en plus, les modèles de boutique, de produit, de panier et de paiement. Les produits, les commandes et les réglages restent dans WooCommerce.",
  "For Drupal 11 and 12: a theme, and a module that brings in the pages, menus and pictures, ready to edit in Drupal.":
    "Pour Drupal 11 et 12 : un thème et un module qui apporte les pages, les menus et les images, modifiables ensuite dans Drupal.",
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
  "Put the theme's folder in Drupal's themes folder and the other one in its modules folder. Then switch on the module under Extend: it brings in the pages, menus and files, and uses the theme.":
    "Placez le dossier du thème dans le dossier themes de Drupal et l’autre dans son dossier modules. Activez ensuite le module dans Extension : il importe les pages, les menus et les fichiers, et utilise le thème.",
  "Put the folder in Drupal's themes folder and choose the theme under Appearance. Drupal's own pages and main menu appear in it.":
    "Placez le dossier dans le dossier themes de Drupal et choisissez le thème dans Apparence. Les pages et le menu principal de Drupal s’y affichent.",
  "Drupal uses the address it is installed at. A list of pages for search engines (sitemap) needs a module such as Simple XML Sitemap.":
    "Drupal utilise l’adresse où il est installé. Une liste de pages pour les moteurs de recherche (sitemap) demande un module comme Simple XML Sitemap.",
  "Drupal's own contact form sends the messages to the site's email address. Set that address in Drupal under Configuration, Basic site settings. Drupal 12 needs the Contact module from drupal.org for it.":
    "Le formulaire de contact de Drupal envoie les messages à l’adresse e-mail du site. Réglez-la dans Drupal : Configuration, Paramètres de base du site. Drupal 12 demande pour cela le module Contact de drupal.org.",
  "The list holds the pages that were published at the time of the export. Change it in Drupal by hand, or export again.":
    "La liste contient les pages publiées au moment de l’export. Modifiez-la dans Drupal ou exportez à nouveau.",
  "A theme holds no pages. Export a website project to bring its pages into Drupal.":
    "Un thème ne contient pas de pages. Exportez un projet de site web pour importer ses pages dans Drupal.",
  "A theme holds no menus. The first menu of the design shows Drupal's main menu.":
    "Un thème ne contient pas de menus. Le premier menu du site affiche le menu principal de Drupal.",
  "The local WordPress preview shows each language on a page of its own, linked by the language switcher. It does not run Polylang.":
    "L’aperçu WordPress local montre chaque langue sur sa propre page, reliée par le sélecteur de langue. Il n’utilise pas Polylang.",
  "Each imported page shows its own language and reading direction. The language switcher links the versions of a page. Addresses such as /fr/ need Polylang and the explicit assignment step in the WordPress content bundle. Review destination navigation after import.":
    "Chaque page importée s’affiche dans sa langue et son sens de lecture. Le sélecteur de langue relie les versions d’une page. Les adresses comme /fr/ demandent Polylang et l’étape d’attribution décrite dans le fichier de contenu WordPress. Vérifiez la navigation après l’import.",
  "Some pages still have a separate page for a language. So this export makes a page for each language of every page. Joined into one page, they would stay one page on the website.":
    "Certaines pages ont encore une page séparée pour une langue. Cet export crée donc une page par langue pour chaque page. Réunies en une seule page, elles resteraient une seule page sur le site.",
  "Your last export kept every language in one page on the website. The add-on for that is not available now, so this export makes a page for each language. The website already online keeps working. Renew the add-on to export one page again.":
    "Votre dernier export gardait toutes les langues dans une seule page du site. Le module nécessaire n’est pas disponible actuellement : cet export crée donc une page par langue. Le site déjà en ligne continue de fonctionner. Renouvelez le module pour exporter à nouveau une seule page.",
};

// Lines that carry a name or a number.
const patterns: [RegExp, string][] = [
  [/^The add-on "(.+)" could not finish, so the export leaves its files out \(([^]+)\)\.$/,
    "Le module « $1 » n’a pas pu terminer : l’export ne contient pas ses fichiers ($2)."],
  [/^The add-on "(.+)" is locked, so the export leaves its files out\. Renew it on the Add-ons screen to have them again\.$/,
    "Le module « $1 » est verrouillé : l’export ne contient pas ses fichiers. Renouvelez-le dans l’écran des modules pour les retrouver."],
  [/^This project is set up for the add-on "(.+)", which is not on this computer, so the export leaves its files out\.$/,
    "Ce projet est réglé pour le module « $1 », qui n’est pas sur cet ordinateur : l’export ne contient pas ses fichiers."],
  [/^(.+) is still being prepared, so visitors do not get it\. Turn it on in the language bar when it is ready\.$/,
    "$1 est encore en préparation : les visiteurs ne la voient pas. Activez-la dans la barre des langues quand elle est prête."],
  [/^(.+): texts not translated yet: (\d+)\. Visitors see the original words there\.$/,
    "Textes à traduire ($1) : $2. Les visiteurs y voient les mots d’origine."],
  [/^(.+): translations to check again: (\d+)\. Their original changed, or they are not finished\.$/,
    "Traductions à revoir ($1) : $2. Leur original a changé, ou elles ne sont pas terminées : les visiteurs les voient telles quelles."],
];

export function exportInFrench(message: string): string {
  const pattern = patterns.find(([source]) => source.test(message));
  return exportFrench[message] ?? (pattern ? message.replace(...pattern) : message);
}
