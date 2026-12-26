import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Desktop, type AddOnOffer } from "../api";
import { useText } from "../i18n/InterfaceLanguage";
import { designProduct } from "./designPack";
import { Icon } from "./icons";
import { planWords } from "./planWords";
import { isDesign, languagesProduct, toolsPermission, type PaidThing } from "./paidTools";
import "./paid-note.css";

type Words = { paid: string; soon: string; ended: string; see: string; names: Record<PaidThing, string> };
const copy: Record<"en" | "fr", Words> = {
  en: {
    paid: "Part of the paid plans.", soon: "Not on sale yet.",
    ended: "Your paid year has ended. Renew it to open this again.", see: "See plans",
    names: {
      "site-css": "Custom CSS", "site-js": "Custom JavaScript", "element-code": "CSS and source code", "mega-menu": "Mega menu",
      "moving-backgrounds": "Moving and fixed backgrounds", motion: "Motion", filters: "Filters for visitors", forms: "Forms with your own questions",
      tabs: "Tabs", slideshow: "Slideshow", embeds: "Map, YouTube and Vimeo", shapes: "Shapes and dividers", spreadsheet: "Paste spreadsheet cells",
      arrangement: "Change arrangement", "area-rows": "Rows of widget areas", gradients: "Gradients and textures",
      position: "Free position and stacking", scrollbar: "Website scrollbar",
      "hero-section": "Hero section", "image-text": "Image with text", "region-layouts": "Header and footer layouts",
      "footer-columns": "Footer columns", "description-list": "Description list", "download-list": "Download list", "paste-list": "Paste list",
      heroes: "Hero patterns", sections: "Finished sections", kits: "Section kits", languages: "Translate",
    },
  },
  fr: {
    paid: "Fait partie des formules payantes.", soon: "Pas encore en vente.",
    ended: "Votre année payée est terminée. Renouvelez-la pour rouvrir ceci.", see: "Voir les formules",
    names: {
      "site-css": "CSS personnalisé", "site-js": "JavaScript personnalisé", "element-code": "CSS et code source", "mega-menu": "Mega menu",
      "moving-backgrounds": "Arrière-plans animés et fixes", motion: "Mouvement", filters: "Filtres pour les visiteurs", forms: "Formulaires avec vos questions",
      tabs: "Onglets", slideshow: "Diaporama", embeds: "Carte, YouTube et Vimeo", shapes: "Formes et séparateurs", spreadsheet: "Coller des cellules de tableur",
      arrangement: "Changer la disposition", "area-rows": "Rangées de zones de widgets", gradients: "Dégradés et textures",
      position: "Position libre et superposition", scrollbar: "Barre de défilement du site",
      "hero-section": "Bannière", "image-text": "Image et texte", "region-layouts": "Modèles d’en-tête et de pied de page",
      "footer-columns": "Colonnes du pied de page", "description-list": "Liste de définitions", "download-list": "Liste de téléchargements", "paste-list": "Coller une liste",
      heroes: "Compositions de bannière", sections: "Sections terminées", kits: "Kits de sections", languages: "Traduire",
    },
  },
};

/** What the person used last, for a note beside it. Its place is kept, since a
 * menu may close and take the element away. */
export type PaidAnchor = { element: HTMLElement; box: DOMRect };

/** What is locked: a tool, or something with its own name, such as a starter. */
export type PaidSubject = PaidThing | { name: string; product: string };

/** A small note beside something locked: which plans hold it, and the way to them. */
export default function PaidTip({ thing, anchor, onSeePlans, onClose }: { thing: PaidSubject; anchor?: PaidAnchor; onSeePlans: () => void; onClose: () => void }) {
  const { locale } = useText(), say = copy[locale];
  const name = typeof thing === "string" ? say.names[thing] : thing.name;
  const product = typeof thing !== "string" ? thing.product : isDesign(thing) ? designProduct : thing === "languages" ? languagesProduct : toolsPermission;
  const note = useRef<HTMLDivElement>(null);
  const [onSale, setOnSale] = useState<boolean | null>(null);
  const [ended, setEnded] = useState(false);
  const [offer, setOffer] = useState<AddOnOffer>();
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    let left = false;
    void Desktop.AddOns().then(async ({ available, online, licences }) => {
      if (!left) { setOnSale(available); setEnded(!!licences?.some(({ notice }) => notice === "ended")); }
      const answer = online ? await Desktop.AddOnOffer() : undefined;
      if (!left) setOffer(answer);
    }).catch(() => undefined);
    return () => { left = true; };
  }, []);

  useEffect(() => {
    note.current?.focus({ preventScroll: true });
    const outside = (e: Event) => { if (!(e.target instanceof Node && note.current?.contains(e.target))) close.current(); };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      if (anchor?.element.isConnected) anchor.element.focus({ preventScroll: true });
      close.current();
    };
    const gone = () => close.current();
    window.addEventListener("pointerdown", outside, true);
    window.addEventListener("focusin", outside, true);
    window.addEventListener("scroll", outside, true);
    window.addEventListener("keydown", escape, true);
    window.addEventListener("resize", gone);
    // A click on the canvas moves the focus into its frame.
    window.addEventListener("blur", gone);
    return () => {
      window.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("focusin", outside, true);
      window.removeEventListener("scroll", outside, true);
      window.removeEventListener("keydown", escape, true);
      window.removeEventListener("resize", gone);
      window.removeEventListener("blur", gone);
    };
  }, [thing, anchor]);

  useLayoutEffect(() => {
    const card = note.current;
    if (!card) return;
    const box = anchor?.box ?? new DOMRect(window.innerWidth / 2, window.innerHeight / 3);
    const edge = 8, width = card.offsetWidth, height = card.offsetHeight;
    card.style.left = `${Math.max(edge, Math.min(box.left, window.innerWidth - width - edge))}px`;
    card.style.top = `${box.bottom + 6 + height <= window.innerHeight - edge ? box.bottom + 6 : Math.max(edge, box.top - height - 6)}px`;
  });

  return createPortal(
    <div className="paid-tip" role="dialog" aria-label={name} tabIndex={-1} ref={note}>
      <strong><Icon name="lock" size={13} />{name}</strong>
      <p>{onSale === false ? say.soon : ended ? say.ended : planWords(locale, offer, product) || say.paid}
        {onSale && <> <button type="button" className="link" onClick={onSeePlans}>{say.see}</button></>}</p>
    </div>,
    // Above an open dialog, only what is inside it can be seen and used.
    (anchor?.element.isConnected && anchor.element.closest("dialog[open]")) || document.body,
  );
}
