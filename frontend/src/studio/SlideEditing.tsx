import { useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "./icons";
import { SettingHelp } from "./SettingHelp";
import { editSlide, slideSummaries } from "./slidesAuthoring";
import { getNode, type Doc, type DNode } from "./doc";
import "./slide-editing.css";

const copy = {
  en: {
    slides: "Slides", slide: "Slide", untitled: "Untitled slide", add: "Add slide",
    edit: "Edit on canvas", image: "Add image…", background: "Slide background…",
    text: "Add text", duplicate: "Duplicate", earlier: "Move earlier", later: "Move later",
    remove: "Remove slide", confirm: "Remove this slide and its contents?", cancel: "Keep slide",
    help: "How to edit a slide",
    stale: "The slideshow changed. Select it again to continue.",
  },
  fr: {
    slides: "Diapositives", slide: "Diapositive", untitled: "Diapositive sans titre", add: "Ajouter une diapositive",
    edit: "Modifier sur le canevas", image: "Ajouter une image…", background: "Arrière-plan de la diapositive…",
    text: "Ajouter du texte", duplicate: "Dupliquer", earlier: "Déplacer avant", later: "Déplacer après",
    remove: "Supprimer la diapositive", confirm: "Supprimer cette diapositive et son contenu ?", cancel: "Conserver la diapositive",
    help: "Comment modifier une diapositive",
    stale: "Le diaporama a changé. Sélectionnez-le à nouveau pour continuer.",
  },
};

type Props = {
  show: string;
  owner: DNode;
  index?: number;
  latest: () => Doc | null;
  change: (doc: Doc, select?: string) => void;
  select: (path: string) => void;
  image: (into: string, index: number | undefined, type: "image") => void;
  background: () => void;
};

export default function SlideEditing({ show, owner, index, latest, change, select, image, background }: Props) {
  const { locale, number, text } = useText();
  const label = copy[locale];
  const [explicit, setExplicit] = useState<number>();
  const [confirm, setConfirm] = useState(false);
  const [stale, setStale] = useState(false);
  const summaries = slideSummaries(owner);
  const active = index ?? Math.min(explicit ?? -1, summaries.length - 1);
  const chosen = active >= 0 && active < summaries.length;
  const path = show + "/" + active;
  const apply = (action: Parameters<typeof editSlide>[4]) => {
    const current = latest();
    const result = current && editSlide(current, show, owner, active, action);
    if (!result) { setStale(true); return; }
    setConfirm(false);
    change(result.doc, result.path);
  };
  const choose = (value: string) => {
    setConfirm(false);
    setStale(false);
    setExplicit(Number(value));
  };
  return (
    <section className="slide-editing" aria-label={label.slides}>
      {index === undefined && <>
        <SettingHelp label={label.help} help={text("studio.slideEditingTip")}>
          <label className="field compact">{label.slides}
            <select value={chosen ? active : -1} onChange={event => choose(event.currentTarget.value)}>
              <option value={-1}>{"—"}</option>
              {summaries.map((summary, i) => <option value={i} key={i}>
                {number.format(i + 1)}. {summary.slice(0, 95) || label.untitled}
              </option>)}
            </select>
          </label>
        </SettingHelp>
        {chosen && <button type="button" onClick={() => select(path)}>{label.edit}</button>}
      </>}
      {index !== undefined && <p className="slide-editing-count">{label.slide} {number.format(index + 1)} / {number.format(summaries.length)}</p>}
      <div className="slide-editing-actions">
        <button type="button" onClick={() => apply("add")}><Icon name="new" size={15} /> {label.add}</button>
        {chosen && <>
          <button type="button" onClick={() => {
            const doc = latest();
            if (!doc || getNode(doc, show) !== owner) { setStale(true); return; }
            image(path, undefined, "image");
          }}><Icon name="image" size={15} /> {label.image}</button>
          <button type="button" onClick={() => apply("text")}><Icon name="paragraph" size={15} /> {label.text}</button>
          {index !== undefined && <button type="button" onClick={background}>{label.background}</button>}
          <button type="button" onClick={() => apply("duplicate")}>{label.duplicate}</button>
          <button type="button" disabled={active === 0} onClick={() => apply("up")}>{label.earlier}</button>
          <button type="button" disabled={active + 1 === summaries.length} onClick={() => apply("down")}>{label.later}</button>
          <button type="button" disabled={summaries.length < 2} aria-expanded={confirm} onClick={() => setConfirm(!confirm)}>{label.remove}</button>
        </>}
      </div>
      {confirm && <div className="slide-editing-actions" role="group" aria-label={label.confirm}>
        <p>{label.confirm}</p>
        <button type="button" onClick={() => setConfirm(false)}>{label.cancel}</button>
        <button type="button" className="danger" onClick={() => apply("remove")}>{label.remove}</button>
      </div>}
      {stale && <p role="alert">{label.stale}</p>}
    </section>
  );
}
