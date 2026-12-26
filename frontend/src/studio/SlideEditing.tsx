import { useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { PaidNote } from "./PaidNote";
import { usePaidTools } from "./paidTools";
import { Icon } from "./icons";
import { ItemRows } from "./ItemRows";
import { SettingHelp } from "./SettingHelp";
import { editSlide, moveSlide, slideSummaries } from "./slidesAuthoring";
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

/** The slides of a slideshow as rows, or, inside a slide, what can be done with it. */
export default function SlideEditing({ show, owner, index, latest, change, select, image, background }: Props) {
  const { locale, number, text } = useText();
  const label = copy[locale];
  const closed = usePaidTools().state !== "open";
  const [confirm, setConfirm] = useState(false);
  const [stale, setStale] = useState(false);
  const summaries = slideSummaries(owner);
  const finish = (result: { doc: Doc; path: string } | null | undefined | "") => {
    setStale(!result);
    if (!result) return;
    setConfirm(false);
    change(result.doc, result.path);
  };
  const apply = (action: Parameters<typeof editSlide>[4], at = index ?? -1) => {
    const current = latest();
    return current && editSlide(current, show, owner, at, action);
  };
  // What is arranged in the list leaves the slideshow selected.
  const arrange = (doc: Doc | null | undefined) => finish(doc && { doc, path: show });
  const addImage = (at: number) => {
    const doc = latest();
    if (!doc || getNode(doc, show) !== owner) { setStale(true); return; }
    image(`${show}/${at}`, undefined, "image");
  };
  const fill = (at: number) => <>
    <button type="button" onClick={() => addImage(at)}><Icon name="image" size={15} /> {label.image}</button>
    <button type="button" onClick={() => finish(apply("text", at))}><Icon name="paragraph" size={15} /> {label.text}</button>
  </>;
  return (
    <section className="slide-editing" aria-label={label.slides}>
      {index === undefined ? <>
        <SettingHelp label={label.help} help={text("studio.slideEditingTip")}><strong>{label.slides}</strong></SettingHelp>
        <ItemRows least={1} confirm={() => label.confirm} drop={label.remove}
          rows={(owner.children ?? []).map((node, at) => ({ node, icon: "image", name: `${number.format(at + 1)}. ${summaries[at].slice(0, 95) || label.untitled}` }))}
          onMove={(from, to) => { const doc = latest(); arrange(doc && moveSlide(doc, show, owner, from, to)); }}
          onDuplicate={closed ? undefined : (at) => arrange(apply("duplicate", at)?.doc)}
          onRemove={(at) => arrange(apply("remove", at)?.doc)}
          body={(at) => <div className="slide-editing-actions">
            <button type="button" className="slide-editing-main" onClick={() => select(`${show}/${at}`)}>{label.edit}</button>
            {fill(at)}
          </div>} />
        {closed ? <PaidNote tool="slideshow" /> : <button type="button" className="slide-editing-add" onClick={() => finish(apply("add"))}><Icon name="new" size={15} /> {label.add}</button>}
      </> : <>
        <p className="slide-editing-count">{label.slide} {number.format(index + 1)} / {number.format(summaries.length)}</p>
        <div className="slide-editing-actions">
          {fill(index)}
          <button type="button" onClick={background}>{label.background}</button>
          {!closed && <><button type="button" onClick={() => finish(apply("add"))}><Icon name="new" size={15} /> {label.add}</button>
          <button type="button" onClick={() => finish(apply("duplicate"))}>{label.duplicate}</button></>}
          <button type="button" disabled={index === 0} onClick={() => finish(apply("up"))}>{label.earlier}</button>
          <button type="button" disabled={index + 1 === summaries.length} onClick={() => finish(apply("down"))}>{label.later}</button>
          <button type="button" disabled={summaries.length <= 1} onClick={() => setConfirm(true)}>{label.remove}</button>
        </div>
        {confirm && <div className="slide-editing-actions" role="group" aria-label={label.confirm}>
          <p>{label.confirm}</p>
          <button type="button" autoFocus onClick={() => setConfirm(false)}>{label.cancel}</button>
          <button type="button" className="danger" onClick={() => finish(apply("remove"))}>{label.remove}</button>
        </div>}
      </>}
      {stale && <p role="alert">{label.stale}</p>}
    </section>
  );
}
