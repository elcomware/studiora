import { useEffect } from "react";
import { interfaceLanguageReady, useText } from "./i18n/InterfaceLanguage";
import { interfaceLocales, isInterfaceLocale } from "./i18n/messages";
import { autosaveChoices, setPrefs, usePrefs } from "./prefs";

// Preferences (atlas screen 27): how Studiora behaves on this computer.
// Every setting here changes something; what is not built yet is said
// in plain words, not offered as a control.
export function PrefsDialog(props: { onClose: () => void }) {
  const p = usePrefs();
  const { text, number } = useText();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && props.onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [props]);
  const check = (key: "rulers" | "guides" | "reopenLast" | "confirmDelete", label: string) => (
    <label className="pref-check">
      <input type="checkbox" checked={p[key]} onChange={(e) => setPrefs({ [key]: e.target.checked })} /> {label}
    </label>
  );
  return (
    <div className="modal-backdrop" role="presentation" onClick={props.onClose}>
      <div
        className="modal prefs"
        role="dialog"
        aria-modal="true"
        aria-labelledby="prefs-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="prefs-title">{text("prefs.title")}</h2>
        <div className="pref-row">
          <label htmlFor="pref-autosave">{text("prefs.saveDelay")}</label>
          <select id="pref-autosave" value={p.autosaveMs} onChange={(e) => setPrefs({ autosaveMs: Number(e.target.value) })}>
            {autosaveChoices.map((ms) => (
              <option key={ms} value={ms}>
                {ms < 1000 ? `${number.format(ms)} ms` : `${number.format(ms / 1000)} s`}
              </option>
            ))}
          </select>
        </div>
        <fieldset>
          <legend>{text("prefs.firstOpen")}</legend>
          {check("rulers", text("prefs.rulers"))}
          {check("guides", text("prefs.guides"))}
        </fieldset>
        <fieldset>
          <legend>{text("prefs.startAndSafety")}</legend>
          {check("reopenLast", text("prefs.reopenLast"))}
          {check("confirmDelete", text("prefs.confirmDelete"))}
        </fieldset>
        {interfaceLanguageReady ? (
          <div className="field compact">
            <label htmlFor="pref-locale">{text("prefs.locale")}</label>
            <select
              id="pref-locale"
              value={p.interfaceLocale}
              onChange={(e) => {
                const locale = e.target.value;
                if (isInterfaceLocale(locale)) setPrefs({ interfaceLocale: locale });
              }}
            >
              {Object.entries(interfaceLocales).map(([locale, info]) => (
                <option key={locale} value={locale} lang={locale}>
                  {info.label}
                </option>
              ))}
            </select>
            <small className="muted">{text("prefs.localeHelp")}</small>
          </div>
        ) : (
          <p className="muted small">{text("prefs.localePending")}</p>
        )}
        <div className="actions">
          <button className="primary" onClick={props.onClose}>
            {text("common.close")}
          </button>
        </div>
      </div>
    </div>
  );
}
