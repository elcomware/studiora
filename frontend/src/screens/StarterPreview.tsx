import { useState } from "react";
import type { StarterInfo } from "../api";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "../studio/icons";
import { planWords } from "../studio/planWords";
import { PlanBadge, usePaidStarters } from "./paidStarters";
import { StarterCover, pictureCount } from "./StarterCover";
import { starterFacts } from "./starterCopy";

const copy = {
  en: { use: "Use this starter", previous: "Previous picture", next: "Next picture", picture: (at: number, of: number) => `Picture ${at} of ${of}` },
  fr: { use: "Utiliser ce modèle", previous: "Image précédente", next: "Image suivante", picture: (at: number, of: number) => `Image ${at} sur ${of}` },
};

/** The pictures of a starter, to look through one by one. Its key is the
 * starter, so that each begins at its home page. */
export function StarterPictures({ starter }: { starter: StarterInfo }) {
  const { locale } = useText(), words = copy[locale];
  const [view, setView] = useState(0);
  const pictures = pictureCount(starter);
  const turn = (by: number) => setView((view + by + pictures) % pictures);
  return <>
    <span aria-hidden="true"><StarterCover starter={starter} large view={view} /></span>
    {pictures > 1 && <div className="starter-pages">
      <button type="button" aria-label={words.previous} title={words.previous} onClick={() => turn(-1)}><Icon name="back" size={14} /></button>
      <span aria-live="polite">{words.picture(view + 1, pictures)}</span>
      <button type="button" aria-label={words.next} title={words.next} onClick={() => turn(1)}><Icon name="forward" size={14} /></button>
    </div>}
  </>;
}

/** The selected starter at a readable size, with the action that uses it. */
export function StarterPreview({ starter, heading: Heading, onUse }: { starter: StarterInfo; heading: "h2" | "h3"; onUse: () => void }) {
  const { locale } = useText(), words = copy[locale];
  const paid = usePaidStarters();
  return <div className="starter-preview">
    <div className="starter-picture"><StarterPictures key={starter.id} starter={starter} /></div>
    <div className="starter-preview-copy">
      <div>
        <Heading>{starter.name}<PlanBadge starter={starter} /></Heading>
        <p className="starter-facts">{starterFacts(locale, starter)}</p>
        <p>{starter.description}</p>
        {starter.product && <p className="starter-plans">{planWords(locale, paid.offer, starter.product)}</p>}
      </div>
      <button type="button" className="primary" aria-haspopup={starter.product ? "dialog" : undefined}
        onClick={(event) => { if (starter.product) paid.show(starter, event.currentTarget); else onUse(); }}>
        {starter.product && <Icon name="lock" size={14} />}{words.use}</button>
    </div>
  </div>;
}
