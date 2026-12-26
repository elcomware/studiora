import { useEffect, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { onNativeClose } from "../nativeClose";

const copy = {
  en: { title: "Something went wrong on this screen", checking: "Keeping your work…",
    safe: "Your work is safe. Open Studiora again to carry on. If a change was not saved yet, the project offers it when it opens.",
    lost: "Your last changes could not be kept. Everything saved before them is safe.", open: "Open again" },
  fr: { title: "Un problème est survenu sur cet écran", checking: "Conservation de votre travail…",
    safe: "Votre travail est en sécurité. Rouvrez Studiora pour continuer. Si une modification n’était pas encore enregistrée, le projet la propose à l’ouverture.",
    lost: "Vos dernières modifications n’ont pas pu être conservées. Tout ce qui était enregistré avant est en sécurité.", open: "Rouvrir" },
};

/** Takes the place of a screen that failed. The window bar around it still works. */
export default function CrashScreen({ kept }: { kept: Promise<boolean> }) {
  const { locale } = useText(), say = copy[locale === "fr" ? "fr" : "en"];
  const [safe, setSafe] = useState<boolean>();
  useEffect(() => { void kept.then(setSafe); }, [kept]);
  // Closing waits only for the copy: there is no editor left to ask.
  useEffect(() => onNativeClose(() => kept.then(() => true), () => undefined), [kept]);
  return <main className="crash-screen" role="alert">
    <h1>{say.title}</h1>
    <p>{safe === undefined ? say.checking : safe ? say.safe : say.lost}</p>
    <button type="button" className="primary" disabled={safe === undefined} onClick={() => window.location.reload()}>{say.open}</button>
  </main>;
}
