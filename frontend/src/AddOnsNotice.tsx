import type { AddOnsState } from "./api";
import { addOnText, licenceNotice } from "./addOnsCopy";
import { useText } from "./i18n/InterfaceLanguage";

/** Says on the start screen that a paid year ends, or that its tools are locked. */
export default function AddOnsNotice({ state, onOpen }: { state: AddOnsState; onOpen: () => void }) {
  const { locale, date } = useText();
  const words = new Set((state.licences ?? []).map((licence) => licenceNotice(locale, licence, date)).filter(Boolean));
  return <>{[...words].map((text) => <div className="banner warn strip" role="status" key={text}>
    {text}<button type="button" className="link" onClick={onOpen}>{addOnText(locale, "open")}</button>
  </div>)}</>;
}
