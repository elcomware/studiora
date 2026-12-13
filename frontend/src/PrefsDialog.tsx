import { useEffect } from "react";
import { autosaveChoices, setPrefs, usePrefs } from "./prefs";

// Preferences (atlas screen 27): how Studiora behaves on this computer.
// Every setting here changes something; what is not built yet is said
// in plain words, not offered as a control.
export function PrefsDialog(props: { onClose: () => void }) {
  const p = usePrefs();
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
        <h2 id="prefs-title">Preferences</h2>
        <div className="pref-row">
          <label htmlFor="pref-autosave">Save after an edit</label>
          <select id="pref-autosave" value={p.autosaveMs} onChange={(e) => setPrefs({ autosaveMs: Number(e.target.value) })}>
            {autosaveChoices.map((ms) => (
              <option key={ms} value={ms}>
                {ms < 1000 ? `${ms} ms` : `${ms / 1000} s`}
              </option>
            ))}
          </select>
        </div>
        <fieldset>
          <legend>A project opened for the first time shows</legend>
          {check("rulers", "Rulers")}
          {check("guides", "Guides")}
        </fieldset>
        <fieldset>
          <legend>Start and safety</legend>
          {check("reopenLast", "Open the last project in Studio at start")}
          {check("confirmDelete", "Ask before deleting a page")}
        </fieldset>
        <p className="muted small">
          Interface language: English. Other languages come with translations (M4). Preferences are kept on this computer, not in
          projects.
        </p>
        <div className="actions">
          <button className="primary" onClick={props.onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
