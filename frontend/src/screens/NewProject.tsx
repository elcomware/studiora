import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { usePrefs } from "../prefs";
import { Desktop, errorMessage, type KindOption, type RecentEntry, type StarterInfo, type TargetInfo } from "../api";
import { shell } from "../shell";
import { CmsLogo } from "../studio/CmsLogo";
import { Icon, type IconName } from "../studio/icons";
import { settleNativeInput } from "../studio/nativeInput";
import { canCreateProject, defaultStarter, folderOf, initialWizard, projectChoices, type Kind } from "../wizard";
import type { Kind as ProjectKind } from "../../bindings/studiora/internal/domain/project/models";
import "./new-project.css";
import { StarterCover } from "./StarterCover";
import { StarterPictures } from "./StarterPreview";
import { PlanBadge, usePaidStarters } from "./paidStarters";
import { starterCopy, starterFacts } from "./starterCopy";

type Catalog = { browser: boolean; kinds: KindOption[]; targets: TargetInfo[]; starters: StarterInfo[] };
type Destination = { key: string; dir: string; error?: string };

const copy = {
  en: { stage: "Starter preview", intro: "Choose a starter, give it a name, and start designing.",
    previous: "Previous starter", next: "Next starter", position: (at: number, of: number) => `${at} of ${of}`,
    folderHelp: "Help with the project folder", platformHelp: "Help with the platform" },
  fr: { stage: "Aperçu du modèle", intro: "Choisissez un modèle, donnez-lui un nom et commencez à créer.",
    previous: "Modèle précédent", next: "Modèle suivant", position: (at: number, of: number) => `${at} sur ${of}`,
    folderHelp: "Aide sur le dossier du projet", platformHelp: "Aide sur la plateforme" },
};

const kindIcon: Record<Kind, IconName> = { site: "page", theme: "template", plugin: "part" };

function SetupHelp({ label, children }: { label: string; children: ReactNode }) {
  return <details className="setup-help">
    <summary aria-label={label}><Icon name="help" size={17} /></summary>
    <div>{children}</div>
  </details>;
}

// Blank comes first, then the complete websites, then the bare ones.
const place = ({ id, bare }: StarterInfo) => id === "blank" ? 0 : bare ? 2 : 1;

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

export default function NewProject({ onCancel, onCreated, startingStarter, recent }: {
  onCancel: () => void;
  onCreated: (dir: string) => void;
  startingStarter?: string;
  recent: RecentEntry[];
}) {
  const { text, locale } = useText();
  const words = copy[locale];
  const paid = usePaidStarters(), { showPaid } = usePrefs();
  const [draft, setDraft] = useState(() => ({ ...initialWizard, starterId: startingStarter ?? initialWizard.starterId,
    parentDir: folderOf(recent[0]?.dir) }));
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
  }, [reload, paid.version]);

  const starters = useMemo(() => (catalog?.starters ?? []).filter((item) => showPaid || !item.product).sort((a, b) => place(a) - place(b)).map((item) => starterCopy(locale, item)), [catalog, locale, showPaid]);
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
  const locked = busy || !!created;
  const position = fitting.findIndex((item) => item.id === starterId);

  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    strip.current?.querySelector(":checked")?.closest("label")?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [starterId, catalog]);
  const pick = (id: string) => setDraft((current) => ({ ...current, starterId: id }));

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

  const submit = useRef<HTMLButtonElement>(null);
  async function createAndOpen() {
    if (starter?.product && !created) {
      if (submit.current) paid.show(starter, submit.current);
      return;
    }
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
      {!catalog && <div className="setup-loading">
        <h1 id="project-setup-title">{text("project.new")}</h1>
        <p role={loadError ? "alert" : "status"}>{loadError || text("wizard.loading")}</p>
        {loadError && <button type="button" onClick={() => setReload((value) => value + 1)}>{text("wizard.retry")}</button>}
        <button type="button" onClick={onCancel}>{text("common.cancel")}</button>
      </div>}

      {catalog && <form onMouseDown={keepTyping} onSubmit={(event) => { event.preventDefault(); void createAndOpen(); }}>
        <section className="setup-stage" aria-label={words.stage} data-kind={kind}>
          <div className="setup-show">
            <div className="setup-window">
              <div className="setup-window-bar" aria-hidden="true"><span>{name || text("wizard.untitled")}</span></div>
              <div className="setup-window-page" key={starterId}>
                {kind === "plugin" ? <span className="setup-plugin"><Icon name="part" size={64} /></span>
                  : starter && starter.id !== "blank" ? <StarterPictures starter={starter} /> : <BlankPage />}
              </div>
            </div>
          </div>
          <div className="setup-caption">
            <div>
              <strong>{starter?.name ?? text("wizard.noStarter")}</strong>{starter && <PlanBadge starter={starter} />}
              {starter && <p>{[starterFacts(locale, starter), starter.description].filter(Boolean).join(" · ")}</p>}
            </div>
            {fitting.length > 1 && <div className="setup-pager">
              <button type="button" aria-label={words.previous} title={words.previous} disabled={locked || position < 1}
                onClick={() => pick(fitting[position - 1].id)}><Icon name="back" size={16} /></button>
              <span>{words.position(position + 1, fitting.length)}</span>
              <button type="button" aria-label={words.next} title={words.next} disabled={locked || position >= fitting.length - 1}
                onClick={() => pick(fitting[position + 1].id)}><Icon name="forward" size={16} /></button>
            </div>}
          </div>
          {fitting.length > 1 && <div className="setup-strip" role="radiogroup" aria-label={text("wizard.step.starter")} ref={strip}>
            {fitting.map((item) => <label key={item.id} title={item.name}>
              <input type="radio" name="project-starter" value={item.id} checked={starterId === item.id} disabled={locked}
                onChange={() => pick(item.id)} />
              <span className="setup-strip-picture" aria-hidden="true">{item.id === "blank" ? <BlankPage /> : <StarterCover starter={item} />}</span>
              <span className="setup-strip-name">{item.name}</span>
              <PlanBadge starter={item} />
            </label>)}
          </div>}
        </section>

        <div className="setup-form">
          <header>
            <h1 id="project-setup-title">{text("project.new")}</h1>
            <p>{words.intro}</p>
          </header>

          <div className="setup-fields">
            <div className="field">
              <label htmlFor="setup-name">{text("wizard.name")}</label>
              <input id="setup-name" autoFocus value={draft.name} maxLength={80} disabled={locked} autoComplete="off"
                placeholder={text("wizard.nameSample")} onChange={(event) => {
                  lastEdit.current = performance.now();
                  setDraft((current) => ({ ...current, name: event.target.value }));
                  setError("");
                }} />
            </div>

            <div className="field">
              <span id="setup-kind">{text("wizard.kind")}</span>
              <div className="setup-kinds" role="radiogroup" aria-labelledby="setup-kind" aria-describedby="setup-kind-help">
                {catalog.kinds.map((option) => {
                  if (!option.id) return null;
                  const id = option.id as Kind;
                  return <label key={id} className="setup-choice">
                    <input type="radio" name="project-kind" value={id} checked={kind === id} disabled={locked}
                      onChange={() => setDraft((current) => ({ ...current, kind: id, starterId: defaultStarter[id] }))} />
                    <Icon name={kindIcon[id]} size={18} />
                    <span>{text(`project.kind.${id}`)}</span>
                  </label>;
                })}
              </div>
              <small id="setup-kind-help" className="setup-hint">{text(`project.kind.${kind}Help`)}</small>
            </div>

            <div className="field">
              {catalog.browser ? <>
                <div className="setup-field-label">
                  <label htmlFor="setup-folder">{text("wizard.serverFolder")}</label>
                  <SetupHelp label={words.folderHelp}>{text("wizard.serverFolderHelp")}</SetupHelp>
                </div>
                <input id="setup-folder" value={draft.parentDir} spellCheck={false} disabled={locked}
                  placeholder="/home/you/Sites"
                  onChange={(event) => { setDraft((current) => ({ ...current, parentDir: event.target.value })); setError(""); }} />
              </> : <>
                <span>{text("wizard.step.folder")}</span>
                <div className="setup-native-folder">
                  <span title={parentDir || undefined}>{parentDir || text("wizard.noFolder")}</span>
                  <button type="button" onClick={() => void chooseFolder()} disabled={locked || picking}>{text("wizard.chooseFolder")}</button>
                </div>
              </>}
            </div>

            <div className="field">
              <div className="setup-field-label">
                <label htmlFor="setup-target">{text(kind === "plugin" ? "wizard.pluginPlatform" : "wizard.previewPlatform")}</label>
                <SetupHelp label={words.platformHelp}>{text(scope?.portable ? "wizard.whyCMS" : "wizard.whyPluginCMS")}</SetupHelp>
              </div>
              <div className="setup-target">
                <CmsLogo id={targetId} size={42} />
                <select id="setup-target" value={targetId} disabled={locked}
                  onChange={(event) => setDraft((current) => ({ ...current, target: event.target.value }))}>
                  {forKind.map((item) => <option key={item.id} value={item.id} disabled={item.status !== "available"}>
                    {item.status === "available" ? item.name : `${item.name} · ${text("wizard.planned", { milestone: item.milestone ?? "" })}`}
                  </option>)}
                </select>
              </div>
            </div>
          </div>

          <footer>
            {error && <p className="banner error" role="alert">{error}</p>}
            <div className="setup-destination">
              <span>{text("wizard.destination")}</span>
              <div aria-live="polite">{created || matchingPreview?.dir ? <code>{created || matchingPreview?.dir}</code> :
                matchingPreview?.error ? text("wizard.previewUnavailable") : valid ?
                  text("wizard.findingFolder") : text("wizard.destinationPending")}</div>
            </div>
            <div className="setup-actions">
              <button type="button" onClick={onCancel} disabled={busy}>{text("common.cancel")}</button>
              <button type="submit" className="primary" ref={submit} disabled={busy || picking || (!valid && !created && !starter?.product)}
                aria-haspopup={starter?.product && !created ? "dialog" : undefined}>
                {starter?.product && !created && <Icon name="lock" size={14} />}{text(busy ? (created ? "wizard.opening" : "wizard.creating") : created ? "wizard.openAgain" : "wizard.createAndOpen")}
              </button>
            </div>
          </footer>
        </div>
      </form>}
    </section>
  );
}
