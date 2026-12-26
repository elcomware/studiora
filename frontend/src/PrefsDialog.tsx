import { ToolDialog } from "./studio/ToolDialog";
import { interfaceLanguageReady, useText } from "./i18n/InterfaceLanguage";
import { interfaceLocales, isInterfaceLocale } from "./i18n/messages";
import { autosaveChoices, setPrefs, usePrefs } from "./prefs";

// Preferences (atlas screen 27): how Studiora behaves on this computer.
// Every setting here changes something; what is not built yet is said
// in plain words, not offered as a control.
export function PrefsDialog(props: { onClose: () => void }) {
  const p = usePrefs();
  const { text, number } = useText();
  const check = (key: "rulers" | "guides" | "reopenLast" | "confirmDelete" | "showPaid", label: string) => (
    <label className="settings-row">
      <span>{label}</span>
      <input type="checkbox" className="switch" checked={p[key]} onChange={(e) => setPrefs({ [key]: e.target.checked })} />
    </label>
  );
  return (
    <ToolDialog title={text("prefs.title")} hint={text("prefs.hint")} icon="settings" size="compact" focusId="pref-autosave" done onClose={props.onClose}>
      <div className="settings-groups">
        <div className="settings-group">
          <div className="settings-row">
            <label htmlFor="pref-autosave">{text("prefs.saveDelay")}</label>
            <select id="pref-autosave" value={p.autosaveMs} onChange={(e) => setPrefs({ autosaveMs: Number(e.target.value) })}>
              {autosaveChoices.map((ms) => (
                <option key={ms} value={ms}>
                  {ms < 1000 ? `${number.format(ms)} ms` : `${number.format(ms / 1000)} s`}
                </option>
              ))}
            </select>
          </div>
          {interfaceLanguageReady && (
            <div className="settings-row">
              <label htmlFor="pref-locale">{text("prefs.locale")}</label>
              <select
                id="pref-locale"
                aria-describedby="pref-locale-help"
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
              <small id="pref-locale-help" className="muted">{text("prefs.localeHelp")}</small>
            </div>
          )}
        </div>
        {!interfaceLanguageReady && <p className="muted small">{text("prefs.localePending")}</p>}
        <fieldset>
          <legend>{text("prefs.firstOpen")}</legend>
          <div className="settings-group">
            {check("rulers", text("prefs.rulers"))}
            {check("guides", text("prefs.guides"))}
          </div>
        </fieldset>
        <fieldset>
          <legend>{text("prefs.startAndSafety")}</legend>
          <div className="settings-group">
            {check("reopenLast", text("prefs.reopenLast"))}
            {check("confirmDelete", text("prefs.confirmDelete"))}
            {check("showPaid", text("prefs.showPaid"))}
          </div>
        </fieldset>
      </div>
    </ToolDialog>
  );
}

export default PrefsDialog;
