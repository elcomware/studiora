import { useText } from "../i18n/InterfaceLanguage";
import type { Designs } from "./designPack";
import { PaidNote } from "./PaidNote";
import type { PaidDesign } from "./paidTools";

const copy = {
  en: { loading: "Loading…", failed: "The finished designs could not open. Your project is safe, and everything else keeps working." },
  fr: { loading: "Chargement…", failed: "Les sections terminées n’ont pas pu s’ouvrir. Votre projet est intact, et tout le reste fonctionne." },
};

/** What stands in place of the finished designs when they are not here. */
export function DesignsNotHere({ what, state }: { what: PaidDesign; state: Exclude<Designs["state"], "ready"> }) {
  const { locale } = useText(), say = copy[locale];
  if (state === "failed") return <p className="banner error" role="alert">{say.failed}</p>;
  if (state !== "locked") return <p className="muted" role="status">{say.loading}</p>;
  return <PaidNote tool={what} />;
}
