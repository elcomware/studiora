import { useText } from "../i18n/InterfaceLanguage";
import { PaidCard } from "./PaidCard";
import { toolsPermission, type PaidTool } from "./paidTools";
import { ToolDialog } from "./ToolDialog";

type Words = { free: string; tools: Record<PaidTool, [name: string, hint: string]> };
const copy: Record<"en" | "fr", Words> = {
  en: {
    free: "You can still build a complete website with the free tools. Where your project already uses this, it stays as it is and keeps exporting.",
    tools: {
      "site-css": ["Custom CSS", "Write your own styles for the whole website."],
      "site-js": ["Custom JavaScript", "Add your own scripts to the whole website."],
      "element-code": ["CSS and source code", "See the code of one element, and write CSS for it alone."],
      "mega-menu": ["Mega menu", "Open a menu item as a wide panel with columns."],
      "moving-backgrounds": ["Moving and fixed backgrounds", "Put a video, a slideshow or moving colours behind a section, or a picture that stays still while the page scrolls."],
      motion: ["Motion", "Let elements appear with an effect as the page opens, or turn them at an angle."],
      filters: ["Filters for visitors", "Let visitors choose which cards they see, by label."],
      forms: ["Forms with your own questions", "Ask what you need: choices, dates, numbers, boxes to tick and more. The contact form is free."],
      tabs: ["Tabs", "Show several panels in one place, one at a time. Expandable sections are free."],
      slideshow: ["Slideshow", "Show several slides in one place, with arrows, dots and timing."],
      embeds: ["Map, YouTube and Vimeo", "Place a map or a video from YouTube or Vimeo on a page. Your own video files are free."],
      shapes: ["Shapes and dividers", "Drawn shapes, and a gallery of dividers between sections. The simple line and wave are free."],
      spreadsheet: ["Paste spreadsheet cells", "Turn cells from Excel or another spreadsheet into a table. Tables you type yourself are free."],
      arrangement: ["Change arrangement", "Give a section another layout, and keep its words and pictures."],
      "area-rows": ["Rows of widget areas", "Add two to four widget areas side by side. A single area is free."],
      gradients: ["Gradients and textures", "Blend colours, or lay a fine pattern over a background."],
      position: ["Free position and stacking", "Place an element anywhere, let elements overlap and choose which one is on top."],
      scrollbar: ["Website scrollbar", "Give the scrollbar of the website its own colours."],
    },
  },
  fr: {
    free: "Vous pouvez toujours créer un site complet avec les outils gratuits. Là où votre projet s’en sert déjà, rien ne change et l’export fonctionne.",
    tools: {
      "site-css": ["CSS personnalisé", "Écrivez vos propres styles pour tout le site."],
      "site-js": ["JavaScript personnalisé", "Ajoutez vos propres scripts à tout le site."],
      "element-code": ["CSS et code source", "Voyez le code d’un élément et écrivez du CSS pour lui seul."],
      "mega-menu": ["Mega menu", "Ouvrez une entrée du menu en un large panneau à colonnes."],
      "moving-backgrounds": ["Arrière-plans animés et fixes", "Placez une vidéo, un diaporama ou des couleurs animées derrière une section, ou une image qui reste immobile pendant le défilement."],
      motion: ["Mouvement", "Faites apparaître les éléments avec un effet à l’ouverture de la page, ou inclinez-les."],
      filters: ["Filtres pour les visiteurs", "Laissez les visiteurs choisir les cartes affichées, par étiquette."],
      forms: ["Formulaires avec vos questions", "Demandez ce qu’il vous faut : choix, dates, nombres, cases à cocher et plus. Le formulaire de contact est gratuit."],
      tabs: ["Onglets", "Montrez plusieurs panneaux au même endroit, un à la fois. Les sections dépliables sont gratuites."],
      slideshow: ["Diaporama", "Montrez plusieurs diapositives au même endroit, avec flèches, points et durée."],
      embeds: ["Carte, YouTube et Vimeo", "Placez une carte ou une vidéo de YouTube ou Vimeo sur une page. Vos propres fichiers vidéo sont gratuits."],
      shapes: ["Formes et séparateurs", "Des formes dessinées et une galerie de séparateurs entre les sections. La ligne simple et la vague sont gratuites."],
      spreadsheet: ["Coller des cellules de tableur", "Transformez des cellules d’Excel ou d’un autre tableur en tableau. Les tableaux saisis à la main sont gratuits."],
      arrangement: ["Changer la disposition", "Donnez une autre mise en page à une section, en gardant ses textes et ses images."],
      "area-rows": ["Rangées de zones de widgets", "Ajoutez deux à quatre zones de widgets côte à côte. Une zone seule est gratuite."],
      gradients: ["Dégradés et textures", "Mélangez des couleurs, ou posez un motif fin sur un arrière-plan."],
      position: ["Position libre et superposition", "Placez un élément où vous voulez, faites-les se chevaucher et choisissez celui du dessus."],
      scrollbar: ["Barre de défilement du site", "Donnez ses propres couleurs à la barre de défilement du site."],
    },
  },
};

/** Tells what a paid tool does, which plans hold it, and leads to the plans. */
export default function PaidToolDialog({ tool, onSeePlans, onClose }: { tool: PaidTool; onSeePlans: () => void; onClose: () => void }) {
  const { locale } = useText(), say = copy[locale];
  const [name, hint] = say.tools[tool];
  return <ToolDialog title={name} size="compact" onClose={onClose}>
    <PaidCard product={toolsPermission} title={name} hint={hint} free={say.free} titled onSeePlans={onSeePlans} />
  </ToolDialog>;
}
