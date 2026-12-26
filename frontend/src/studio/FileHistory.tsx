import { useEffect, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import type { Message } from "../i18n/messages";
import { Desktop, errorMessage } from "../api";
import { askConfirm, askText } from "../dialogs";
import { Icon } from "./icons";

// FileHistory keeps named versions of the design (atlas screen 36, backup
// and recovery), in .studiora/history inside the project. Restoring keeps
// the design it replaces as a version first, so a restore can be undone.
// Both work on the saved design, so they wait until every change is saved.
export default function FileHistory(props: { dir: string; saved: boolean; revision: number; onSave: () => void; onRestored: () => void; onReadDraft: (id: string, interrupted?: boolean) => void }) {
  const { dateTime, number, text } = useText();
  type Version = NonNullable<Awaited<ReturnType<typeof Desktop.Versions>>>[number];
  const [versions, setVersions] = useState<Version[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  type Changes = NonNullable<Awaited<ReturnType<typeof Desktop.CompareVersion>>>;
  const [compared, setCompared] = useState<{ id: string; name: string; changes: Changes } | null>(null);
  const refresh = () =>
    Desktop.Versions(props.dir)
      .then((v) => setVersions(v ?? []))
      .catch((e) => setError(errorMessage(e)));
  useEffect(() => {
    refresh();
  }, [props.dir]);

  const run = async (f: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await f();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const keep = () =>
    run(async () => {
      const name = await askText(
        text("history.name"),
        text("history.versionOf", { date: dateTime.format(new Date()) }),
        text("history.keep"),
      );
      if (name === null) return;
      await Desktop.SaveVersion(props.dir, name);
      await refresh();
    });
  const restore = (v: Version) =>
    run(async () => {
      if (!(await askConfirm(text("history.restorePrompt", { name: v.name }), { ok: text("history.restore") }))) return;
      await Desktop.RestoreVersion(props.dir, v.id);
      props.onRestored();
    });
  const remove = (v: Version) =>
    run(async () => {
      if (!(await askConfirm(text("history.deletePrompt", { name: v.name }), { ok: text("history.delete"), danger: true })))
        return;
      await Desktop.DeleteVersion(props.dir, v.id);
      setCompared((current) => current?.id === v.id ? null : current);
      await refresh();
    });
  const compare = (v: Version) =>
    run(async () => setCompared({ id: v.id, name: v.name, changes: (await Desktop.CompareVersion(props.dir, v.id)) ?? [] }));
  const wait = props.saved ? undefined : text("history.waitSave");

  return (
    <div className="file-columns file-history">
      <div>
        <div className="file-card file-now">
          <div>
            <strong>{text("history.now")}</strong>
            <small>{text("history.revision", { revision: number.format(props.revision) })}</small>
            {!props.saved && (
              <small>
                {text("history.notSaved")}{" "}
                <button type="button" className="link" onClick={props.onSave}>{text("file.saveNow")}</button>
              </small>
            )}
          </div>
          <button type="button" className="primary" onClick={keep} disabled={busy || !props.saved} title={wait}>{text("history.keepVersion")}</button>
        </div>
        {error && <p className="banner error" role="alert">{error}</p>}
        {versions === null ? (
          <p className="muted">{text("project.loading")}</p>
        ) : versions.length === 0 ? (
          <p className="file-empty">{text("history.noVersions")}</p>
        ) : (
          <ul className="file-versions" aria-label={text("history.versions")}>
            {versions.map((v) => (
              <li key={v.id} data-compared={compared?.id === v.id || undefined}>
                <span>
                  <strong>{v.name}</strong>
                  <small>{text("history.versionLabel", { date: dateTime.format(new Date(v.at)), revision: number.format(v.revision) })}</small>
                </span>
                <button type="button" onClick={() => compare(v)} disabled={busy}>{text("history.compare")}</button>
                {v.draft ? (
                  <button type="button" onClick={() => props.onReadDraft(v.id, v.interrupted)} disabled={busy || !props.saved} title={wait}>
                    {text("history.editDraft")}
                  </button>
                ) : (
                  <button type="button" onClick={() => restore(v)} disabled={busy || !props.saved} title={wait}>{text("history.restore")}</button>
                )}
                <button type="button" className="icon-btn" aria-label={text("history.deleteNamed", { name: v.name })} title={text("history.delete")}
                  onClick={() => remove(v)} disabled={busy}>
                  <Icon name="trash" size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {compared ? (
        <section className="file-card file-changes" aria-label={text("history.changes")}>
          <header>
            <h3>{text("history.since", { name: compared.name })}</h3>
            <button type="button" className="link" onClick={() => setCompared(null)}>{text("common.close")}</button>
          </header>
          {compared.changes.length === 0 ? (
            <p className="muted">{text("history.noChanges")}</p>
          ) : (
            <ul>
              {compared.changes.map((c, i) => (
                <li key={i} data-change={c.kind}>
                  <span>{text(c.kind === "added" ? "history.added" : c.kind === "removed" ? "history.removed" : "history.changed")}</span>{" "}
                  <div>
                    {areaNames[c.area] ? text(areaNames[c.area]!) : c.area === "site" ? "" : c.area} <strong>{c.name}</strong>
                    {c.note && <small>{c.note}</small>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : !!versions?.length && <p className="file-empty">{text("history.compareHint")}</p>}
    </div>
  );
}

const areaNames: Partial<Record<string, Message>> = {
  page: "history.area.page",
  part: "history.area.part",
  template: "history.area.template",
  menu: "history.area.menu",
  styles: "history.area.styles",
};
