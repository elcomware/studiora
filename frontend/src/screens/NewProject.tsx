import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Desktop, errorMessage, type KindOption, type StarterInfo, type TargetInfo } from "../api";
import { shell } from "../shell";
import { Icon, type IconName } from "../studio/icons";
import { settleNativeInput } from "../studio/nativeInput";
import { canCreateProject, defaultStarter, initialWizard, projectChoices, type Kind } from "../wizard";
import type { Kind as ProjectKind } from "../../bindings/studiora/internal/domain/project/models";
import "./new-project.css";
import { StarterCover } from "./StarterCover";
import { starterCopy } from "./starterCopy";

type Catalog = { browser: boolean; kinds: KindOption[]; targets: TargetInfo[]; starters: StarterInfo[] };
type Destination = { key: string; dir: string; error?: string };

const kindIcon: Record<Kind, IconName> = { site: "page", theme: "template", plugin: "part" };

function SetupHelp({ label, children }: { label: string; children: ReactNode }) {
  return <details className="setup-help">
    <summary aria-label={label}><Icon name="help" size={17} /></summary>
    <div>{children}</div>
  </details>;
}

// The outline of an empty page: a header, an open middle and a footer.
function BlankPage() {
  return <span className="setup-blank-page"><i /><i /><i /></span>;
}

// On a busy computer the desktop window can receive a click before the last
// keystrokes. Moving focus to the button would drop them, so a field being
// typed in keeps its focus and the action waits for the typing to arrive.
const isTyping = () => document.activeElement instanceof HTMLInputElement && document.activeElement.type !== "radio";
const keepTyping = (event: MouseEvent) => {
  if (isTyping() && (event.target as Element).closest("button")) event.preventDefault();
};

export default function NewProject({ onCancel, onCreated, startingStarter }: {
  onCancel: () => void;
  onCreated: (dir: string) => void;
  startingStarter?: string;
}) {
  const { text, locale } = useText();
  const french = locale === "fr";
  const [draft, setDraft] = useState(() => ({ ...initialWizard, starterId: startingStarter ?? initialWizard.starterId }));
  const [catalog, setCatalog] = useState<Catalog>();
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [preview, setPreview] = useState<Destination>();
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [created, setCreated] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoadError("");
    Promise.all([shell(), Desktop.Kinds(), Desktop.Targets(), Desktop.Starters()]).then(([sh, kinds, targets, starters]) => {
      if (active) setCatalog({ browser: sh.browser, kinds: kinds ?? [], targets: targets ?? [], starters: starters ?? [] });
    }, (reason) => { if (active) setLoadError(errorMessage(reason)); });
    return () => { active = false; };
  }, [reload]);

  const starters = useMemo(() => (catalog?.starters ?? []).map((item) => starterCopy(locale, item)), [catalog, locale]);
  const { forKind, fitting, target, starter } = projectChoices(draft, catalog?.targets ?? [], starters);
  const kind = draft.kind, name = draft.name.trim(), parentDir = draft.parentDir.trim();
  const targetId = target?.id ?? "", starterId = starter?.id ?? "";
  const input = useMemo(() => ({ kind: kind as ProjectKind, name, target: targetId, starterId, parentDir }),
    [kind, name, targetId, starterId, parentDir]);
  const key = JSON.stringify(input);
  const valid = canCreateProject({ ...input, kind });
  const latest = useRef(input);
  latest.current = input;
  const lastEdit = useRef(0);
  const starting = useRef(false);
  const matchingPreview = preview?.key === key ? preview : undefined;
  const scope = catalog?.kinds.find((choice) => choice.id === kind);

  // The displayed path must belong to the exact current inputs. Slow
  // previews of earlier names or folders can never replace that path.
  useEffect(() => {
    if (!valid || created) return;
    let active = true;
    const timer = window.setTimeout(() => {
      Desktop.Preview(input).then(({ dir }) => {
        if (active) setPreview({ key, dir });
      }, (reason) => {
        if (active) setPreview({ key, dir: "", error: errorMessage(reason) });
      });
    }, 120);
    return () => { active = false; window.clearTimeout(timer); };
  }, [created, input, key, valid]);

  async function typingArrived() {
    if (catalog && !catalog.browser && isTyping()) await settleNativeInput(() => lastEdit.current);
  }

  async function chooseFolder() {
    setError("");
    setPicking(true);
    try {
      await typingArrived();
      const dir = await Desktop.ChooseFolder(text("wizard.folderPrompt"));
      if (dir) setDraft((current) => ({ ...current, parentDir: dir }));
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setPicking(false);
    }
  }

  async function createAndOpen() {
    if (busy || starting.current || (!valid && !created)) return;
    starting.current = true;
    if (!created) await typingArrived(); // before the fields are disabled
    setBusy(true);
    setError("");
    let dir = created;
    try {
      if (!dir) {
        dir = (await Desktop.Create(latest.current)).dir;
        setCreated(dir);
      }
      const project = await Desktop.OpenStudio(dir);
      onCreated(project.dir);
    } catch (reason) {
      setError(dir ? text("wizard.openError", { reason: errorMessage(reason) }) : errorMessage(reason));
    } finally {
      starting.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="project-setup" aria-labelledby="project-setup-title">
      <header className="setup-heading">
        <span className="desk-kicker">{french ? "CONFIGURATION" : "PROJECT SETUP"}</span>
        <h1 id="project-setup-title">{text("project.new")}</h1>
        <p>{french ? "Nommez le projet et choisissez son emplacement." : "Name your project and choose where to save it."}</p>
      </header>

      {!catalog && <div className="setup-loading">
        <p role={loadError ? "alert" : "status"}>{loadError || text("wizard.loading")}</p>
        {loadError && <button type="button" onClick={() => setReload((value) => value + 1)}>{text("wizard.retry")}</button>}
        <button type="button" onClick={onCancel}>{text("common.cancel")}</button>
      </div>}

      {catalog && <form onMouseDown={keepTyping} onSubmit={(event) => { event.preventDefault(); void createAndOpen(); }}>
        <div className="setup-columns">
          <div className="setup-fields">
            <section className="setup-section">
              <header>
                <h2 id="setup-kind">{text("wizard.kind")}</h2>
                <p id="setup-kind-help">{text(`project.kind.${kind}Help`)}</p>
              </header>
              <div className="setup-kinds" role="radiogroup" aria-labelledby="setup-kind" aria-describedby="setup-kind-help">
                {catalog.kinds.map((option) => {
                  if (!option.id) return null;
                  const id = option.id as Kind;
                  return <label key={id} className="setup-choice">
                    <input type="radio" name="project-kind" value={id} checked={kind === id} disabled={busy || !!created}
                      onChange={() => setDraft((current) => ({ ...current, kind: id, starterId: defaultStarter[id] }))} />
                    <Icon name={kindIcon[id]} size={18} />
                    <span>{text(`project.kind.${id}`)}</span>
                  </label>;
                })}
              </div>
            </section>

            <section className="setup-section" aria-labelledby="setup-details">
              <header>
                <h2 id="setup-details">{french ? "Informations du projet" : "Project details"}</h2>
                <p>{french ? "Le projet est enregistré dans son propre dossier." : "The project is saved in a folder of its own."}</p>
              </header>
              <div className="setup-controls">
                <div className="setup-basics">
                  <div className="field">
                    <label htmlFor="setup-name">{text("wizard.name")}</label>
                    <input id="setup-name" autoFocus value={draft.name} maxLength={80} disabled={busy || !!created}
                      placeholder={text("wizard.nameSample")} onChange={(event) => {
                        lastEdit.current = performance.now();
                        setDraft((current) => ({ ...current, name: event.target.value }));
                        setError("");
                      }} />
                  </div>

                  <div className="field">
                    {catalog.browser ? <>
                      <div className="setup-field-label">
                        <label htmlFor="setup-folder">{text("wizard.serverFolder")}</label>
                        <SetupHelp label={french ? "Aide sur le dossier du projet" : "Help with the project folder"}>
                          {text("wizard.serverFolderHelp")}
                        </SetupHelp>
                      </div>
                      <input id="setup-folder" value={draft.parentDir} spellCheck={false} disabled={busy || !!created}
                        placeholder="/home/you/Sites"
                        onChange={(event) => { setDraft((current) => ({ ...current, parentDir: event.target.value })); setError(""); }} />
                    </> : <>
                      <span>{text("wizard.step.folder")}</span>
                      <div className="setup-native-folder">
                        <button type="button" onClick={() => void chooseFolder()} disabled={busy || picking || !!created}>
                          {text(parentDir ? "wizard.changeFolder" : "wizard.chooseFolder")}
                        </button>
                        <span>{parentDir || text("wizard.noFolder")}</span>
                      </div>
                    </>}
                  </div>
                </div>

                <details className="setup-options" open={startingStarter ? true : undefined}>
                  <summary><span>{text("wizard.options")}</span>
                    <small>{[target?.name, starter?.name].filter(Boolean).join(" · ")}</small>
                  </summary>
                  <div className="setup-option-fields">
                    <div className="field">
                      <div className="setup-field-label">
                        <label htmlFor="setup-target">{text(kind === "plugin" ? "wizard.pluginPlatform" : "wizard.previewPlatform")}</label>
                        <SetupHelp label={french ? "Aide sur la plateforme" : "Help with the platform"}>
                          {text(scope?.portable ? "wizard.whyCMS" : "wizard.whyPluginCMS")}
                        </SetupHelp>
                      </div>
                      <select id="setup-target" value={targetId} disabled={busy || !!created}
                        onChange={(event) => setDraft((current) => ({ ...current, target: event.target.value }))}>
                        {forKind.map((item) => <option key={item.id} value={item.id} disabled={item.status !== "available"}>
                          {item.status === "available" ? item.name : `${item.name} · ${text("wizard.planned", { milestone: item.milestone ?? "" })}`}
                        </option>)}
                      </select>

                    </div>
                    <div className="field">
                      <label htmlFor="setup-starter">{text("wizard.step.starter")}</label>
                      <select id="setup-starter" value={starterId} disabled={!fitting.length || busy || !!created}
                        onChange={(event) => setDraft((current) => ({ ...current, starterId: event.target.value }))}>
                        {fitting.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                      </select>
                      {!starter && <small className="setup-hint">{text("wizard.noStarter")}</small>}
                    </div>
                  </div>
                </details>
              </div>
            </section>
            {error && <p className="banner error" role="alert">{error}</p>}
            {fitting.length > 1 && <section className="setup-section" aria-labelledby="setup-layouts">
              <header>
                <h2 id="setup-layouts">{french ? "Choisir un modèle" : "Choose a starter"}</h2>
                <p>{french ? "Vous pourrez modifier chaque partie ensuite." : "You can edit every part of it afterwards."}</p>
              </header>
              <div className="setup-starter-grid" data-many={fitting.length > 5 || undefined}>
                {fitting.map((item) => <button type="button" key={item.id} data-blank={item.id === "blank" || undefined} aria-pressed={starterId === item.id}
                  disabled={busy || !!created}
                  onClick={() => setDraft((current) => ({ ...current, starterId: item.id }))}>
                  <span className="setup-card-preview" aria-hidden="true">{item.id === "blank" ? <BlankPage /> : <StarterCover id={item.id} />}</span>
                  <span className="setup-card-copy"><strong>{item.name}</strong><small>{item.description}</small></span>
                </button>)}
              </div>
            </section>}
          </div>

          <aside className="setup-summary" aria-label={text("wizard.summary")}>
            <div className="setup-summary-body">
              <h2 className="desk-kicker">{text("wizard.summary")}</h2>
              {kind !== "plugin" && <div className="setup-thumbnail" aria-hidden="true">
                {starter && starter.id !== "blank" ? <StarterCover key={starter.id} id={starter.id} /> : <BlankPage />}
              </div>}
              <dl>
                <div><dt>{text("wizard.name")}</dt><dd>{name || text("wizard.untitled")}</dd></div>
                <div><dt>{text("wizard.step.starter")}</dt><dd><span>{starter?.name ?? "—"}</span>{starter && <small className="setup-hint">{starter.description}</small>}</dd></div>
                <div><dt>{text(kind === "plugin" ? "wizard.pluginPlatform" : "wizard.previewPlatform")}</dt><dd>{target?.name ?? "—"}</dd></div>
                <div className="setup-destination">
                  <dt>{text("wizard.destination")}</dt>
                  <dd aria-live="polite">{created || matchingPreview?.dir ? <code>{created || matchingPreview?.dir}</code> :
                    matchingPreview?.error ? text("wizard.previewUnavailable") : valid ?
                      text("wizard.findingFolder") : text("wizard.destinationPending")}</dd>
                </div>
              </dl>
              <footer className="setup-actions">
                <button type="submit" className="primary" disabled={busy || picking || (!valid && !created)}>
                  {text(busy ? (created ? "wizard.opening" : "wizard.creating") : created ? "wizard.openAgain" : "wizard.createAndOpen")}
                </button>
                <button type="button" onClick={onCancel} disabled={busy}>{text("common.cancel")}</button>
              </footer>
            </div>
          </aside>
        </div>
      </form>}
    </section>
  );
}
