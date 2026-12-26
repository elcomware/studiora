import { useId } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { ImageField, VideoField } from "./assets";
import { backgroundMode, backgroundModes, chooseBackground, moreBackgroundImages, setBackground, setBackgroundSlide, type BackgroundMode } from "./backgroundChoice";
import { colourToken } from "./customColour";
import { getNode, type DNode, type Doc } from "./doc";
import { Icon, type IconName } from "./icons";
import { PaidNote } from "./PaidNote";
import { usePaidTools } from "./paidTools";
import { PrecisionColour } from "./PrecisionColour";
import "./background-choice.css";

const icons: Record<BackgroundMode, IconName> = { "": "background", picture: "image", slideshow: "slides", colours: "gradient", video: "video" };
const words = {
  en: {
    choose: "Behind the content", modes: { "": "Colour only", picture: "Picture", slideshow: "Slideshow", colours: "Moving colours", video: "Video" },
    video: "Video", still: "Picture shown before the video plays",
    noStill: "Add this picture. Visitors see it while the video loads, and it stands in for the video on the canvas.", picture: "Picture", slide: (n: number) => `Picture ${n}`,
    seconds: "Seconds per picture", colour: (n: number) => `Colour ${n}`, button: "Play and pause button, at the bottom",
    places: { "": "End", center: "Centre", start: "Start" },
    moves: "It plays by itself, without sound. Visitors who prefer less motion see it still until they press play.",
    tint: "To keep words readable, add a colour over it under Gradient and texture.",
    old: "This video has no pause button yet.", add: "Add the button",
  },
  fr: {
    choose: "Derrière le contenu", modes: { "": "Couleur seule", picture: "Image", slideshow: "Diaporama", colours: "Couleurs animées", video: "Vidéo" },
    video: "Vidéo", still: "Image affichée avant la vidéo",
    noStill: "Ajoutez cette image. Les visiteurs la voient pendant le chargement, et elle remplace la vidéo dans l’éditeur.", picture: "Image", slide: (n: number) => `Image ${n}`,
    seconds: "Secondes par image", colour: (n: number) => `Couleur ${n}`, button: "Bouton lecture et pause, en bas",
    places: { "": "Fin", center: "Centre", start: "Début" },
    moves: "L’animation démarre seule, sans son. Les visiteurs qui préfèrent moins de mouvement la voient fixe jusqu’à ce qu’ils appuient sur lecture.",
    tint: "Pour garder les mots lisibles, ajoutez une couleur par-dessus dans Dégradé et texture.",
    old: "Cette vidéo n’a pas encore de bouton pause.", add: "Ajouter le bouton",
  },
};

export function BackgroundChoiceFields({ path, node, device, latest, onChange }: {
  path: string; node: DNode; device: string; latest: () => Doc | null; onChange: (doc: Doc) => void;
}) {
  const id = useId();
  const { locale, text } = useText();
  // One screen size has a picture field of its own, which the ribbon goes to.
  const pictureId = device ? `${id}-picture` : "st-backgroundImage";
  const copy = words[locale === "fr" ? "fr" : "en"];
  const p = node.props ?? {};
  const mode = backgroundMode(node);
  const tools = usePaidTools();
  // Without the plan a moving background keeps its settings; its pictures can change.
  const lock = tools.state === "open" ? null : (value: BackgroundMode) => value !== "" && value !== "picture";
  const held = !!lock?.(mode);
  const edit = (change: (doc: Doc) => Doc) => {
    const current = latest();
    if (!current || getNode(current, path)?.type !== "group") return;
    const next = change(current);
    if (next !== current) onChange(next);
  };
  const put = (values: Record<string, string>) => edit((doc) => setBackground(doc, path, values));
  const slides = moreBackgroundImages.map((key) => p[key] ?? "").filter(Boolean);
  const colours = latest()?.tokens.colors;
  return <div className="background-choice" data-changed={mode || undefined}>
    <fieldset>
      <legend>{copy.choose}</legend>
      <div className="background-choice-modes">
        {backgroundModes.filter((value) => tools.state !== "hidden" || value === mode || !lock?.(value)).map((value) => <label key={value} data-locked={lock?.(value) && value !== mode || undefined} title={lock?.(value) && value !== mode ? text("ribbon.paid") : undefined} data-checked={mode === value || undefined}>
          <input type="radio" name={`${id}-mode`} value={value} checked={mode === value} data-style-prop={value === "video" ? "backgroundVideo" : value === "picture" ? "backgroundImage" : undefined}
            aria-description={lock?.(value) && value !== mode ? text("ribbon.paid") : undefined}
            onChange={() => lock?.(value) ? tools.show("moving-backgrounds") : edit((doc) => chooseBackground(doc, path, value))} />
          <Icon name={icons[value]} size={18} />
          <span>{copy.modes[value]}</span>
          {lock?.(value) && value !== mode && <Icon name="lock" size={11} />}
        </label>)}
      </div>
    </fieldset>
    {mode === "video" && !held && <div className="field compact">
      <label htmlFor="st-backgroundVideo">{copy.video}</label>
      <VideoField id="st-backgroundVideo" value={p.backgroundVideo ?? ""} onChange={(value) => put({ backgroundVideo: value })} />
      {p.backgroundVideo && !p.backgroundMode && <p className="muted small">{copy.old} <button type="button" className="small" onClick={() => put({})}>{copy.add}</button></p>}
    </div>}
    {mode && mode !== "colours" && <div className="field compact">
      <label htmlFor={pictureId}>{mode === "video" ? copy.still : mode === "slideshow" ? copy.slide(1) : copy.picture}</label>
      <ImageField id={pictureId} value={p.backgroundImage ?? ""} onChange={(value) => put({ backgroundImage: value })} />
      {mode === "video" && p.backgroundVideo && !p.backgroundImage && <p className="muted small">{copy.noStill}</p>}
    </div>}
    {mode === "slideshow" && <>
      {[...slides, ""].slice(0, moreBackgroundImages.length).map((value, index) => <div className="field compact" key={index}>
        <label htmlFor={`${id}-slide-${index}`}>{copy.slide(index + 2)}</label>
        <ImageField id={`${id}-slide-${index}`} value={value} onChange={(picture) => edit((doc) => setBackgroundSlide(doc, path, index, picture))} />
      </div>)}
      {!held && <div className="field compact">
        <label htmlFor={`${id}-seconds`}>{copy.seconds}</label>
        <select id={`${id}-seconds`} value={p.backgroundSeconds || "6"} onChange={(event) => put({ backgroundSeconds: event.target.value })}>
          {[...new Set(["3", "4", "5", "6", "8", "10", "15", "20", "30", p.backgroundSeconds || "6"])].sort((a, b) => Number(a) - Number(b))
            .map((value) => <option key={value}>{value}</option>)}
        </select>
      </div>}
    </>}
    {mode === "colours" && !held && ["gradientFrom", "gradientVia", "gradientTo"].map((key, index) => <div className="field compact background-choice-colour" key={key}>
      <span>{copy.colour(index + 1)}</span>
      <PrecisionColour label={copy.colour(index + 1)} usePalette value={colours?.find((colour) => colour.slug === p[key])?.value}
        onApply={(hex) => edit((doc) => {
          const next = colourToken(doc, hex);
          return next ? setBackground(next.doc, path, { [key]: next.slug }) : doc;
        })} />
    </div>)}
    {mode && mode !== "picture" && !held && <>
      <div className="field compact">
        <label htmlFor={`${id}-button`}>{copy.button}</label>
        <select id={`${id}-button`} value={p.backgroundButton ?? ""} onChange={(event) => put({ backgroundButton: event.target.value })}>
          {(["", "center", "start"] as const).map((place) => <option key={place} value={place}>{copy.places[place]}</option>)}
        </select>
      </div>
      <p className="muted small">{copy.moves}</p>
    </>}
    {held && <PaidNote tool="moving-backgrounds" />}
    {mode && mode !== "colours" && <p className="muted small">{copy.tint}</p>}
  </div>;
}
