import { useEffect, useReducer, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Desktop, errorMessage, type KindOption, type StarterInfo, type TargetInfo } from "../api";
import { shell } from "../shell";
import { canAdvance, defaultStarter, initialWizard, steps, wizardReducer, type Kind, type WizardState } from "../wizard";
import type { Kind as ProjectKind } from "../../bindings/studiora/internal/domain/project/models";

const titles = {
  kind: "wizard.step.kind",
  name: "wizard.step.name",
  target: "wizard.step.target",
  starter: "wizard.step.starter",
  folder: "wizard.step.folder",
} as const;

const request = (s: WizardState) => ({
  kind: s.kind as ProjectKind,
  name: s.name,
  target: s.target,
  starterId: s.starterId,
  parentDir: s.parentDir,
});

export function NewProject(props: { onCancel: () => void; onCreated: (dir: string) => void }) {
  const { text } = useText();
  const [s, dispatch] = useReducer(wizardReducer, initialWizard);
  const [kinds, setKinds] = useState<KindOption[]>([]);
  const [targets, setTargets] = useState<TargetInfo[]>([]);
  const [starters, setStarters] = useState<StarterInfo[]>([]);
  const [preview, setPreview] = useState({ slug: "", dir: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [browser, setBrowser] = useState(false);

  useEffect(() => {
    shell().then((sh) => setBrowser(sh.browser));
    Desktop.Kinds().then((o) => setKinds(o ?? []));
    Desktop.Targets().then((o) => setTargets(o ?? []));
    Desktop.Starters().then((o) => setStarters(o ?? []));
  }, []);

  useEffect(() => {
    Desktop.Preview(request(s)).then(setPreview);
  }, [s]);

  const forKind = targets.filter((t) => t.kinds?.includes(s.kind as ProjectKind));
  const fitting = starters.filter(
    (st) => st.kinds?.includes(s.kind as ProjectKind) && (!st.targets?.length || st.targets.includes(s.target)),
  );

  // Keep the chosen target and starter valid for the kind and target.
  useEffect(() => {
    const current = forKind.find((t) => t.id === s.target);
    if (forKind.length && (!current || current.status !== "available")) {
      const first = forKind.find((t) => t.status === "available");
      dispatch({ type: "setTarget", target: first?.id ?? "" });
    }
  }, [s.kind, targets]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (fitting.length && !fitting.some((st) => st.id === s.starterId)) {
      const pick = fitting.find((st) => st.id === defaultStarter[s.kind]) ?? fitting[0];
      dispatch({ type: "setStarter", starterId: pick.id });
    }
  }, [s.kind, s.target, starters]); // eslint-disable-line react-hooks/exhaustive-deps

  async function chooseFolder() {
    setError("");
    try {
      const dir = await Desktop.ChooseFolder(text("wizard.folderPrompt"));
      if (dir) dispatch({ type: "setFolder", parentDir: dir });
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function create() {
    setBusy(true);
    setError("");
    try {
      const sum = await Desktop.Create(request(s));
      props.onCreated(sum.dir);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const last = s.step === "folder";
  const portable = kinds.find((k) => k.id === s.kind)?.portable;
  const ready = canAdvance(s) && (s.step !== "starter" || fitting.some((st) => st.id === s.starterId));
  return (
    <section className="wizard">
      <ol className="steps" aria-label={text("wizard.steps")}>
        {steps.map((st) => (
          <li key={st} aria-current={st === s.step ? "step" : undefined}>
            {text(titles[st])}
          </li>
        ))}
      </ol>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!ready) return;
          if (last) create();
          else dispatch({ type: "next" });
        }}
      >
        {s.step === "kind" && (
          <fieldset className="choices cards">
            <legend>{text("wizard.kind")}</legend>
            {kinds.map((k) => (
              <label key={k.id} className="choice card">
                <input
                  type="radio"
                  name="kind"
                  value={k.id}
                  checked={s.kind === k.id}
                  onChange={() => dispatch({ type: "setKind", kind: k.id as Kind })}
                />
                <strong>{k.id ? text(`project.kind.${k.id}`) : k.name}</strong>
                <small className="muted">{k.id ? text(`project.kind.${k.id}Help`) : k.description}</small>
              </label>
            ))}
          </fieldset>
        )}

        {s.step === "name" && (
          <label className="field">
            <span>{text("wizard.name")}</span>
            <input
              autoFocus
              value={s.name}
              maxLength={80}
              onChange={(e) => dispatch({ type: "setName", name: e.target.value })}
              placeholder={text("wizard.nameSample")}
            />
            {preview.slug && <small className="muted">{text("wizard.slug", { slug: preview.slug })}</small>}
          </label>
        )}

        {s.step === "target" && (
          <fieldset className="choices">
            <legend>{text("wizard.cms")}</legend>
            <p className="muted hint">{text(portable ? "wizard.whyCMS" : "wizard.whyPluginCMS")}</p>
            {forKind.map((t) => {
              const available = t.status === "available";
              return (
                <label key={t.id} className={available ? "choice" : "choice disabled"}>
                  <input
                    type="radio"
                    name="target"
                    value={t.id}
                    disabled={!available}
                    checked={s.target === t.id}
                    onChange={() => dispatch({ type: "setTarget", target: t.id })}
                  />
                  <span className="grow">
                    <strong>{t.name}</strong> <small className="muted">{t.description}</small>
                  </span>
                  {!available && <small className="badge">{text("wizard.planned", { milestone: t.milestone ?? "" })}</small>}
                  {available && t.live && <small className="badge ok">{text("wizard.live")}</small>}
                </label>
              );
            })}
          </fieldset>
        )}

        {s.step === "starter" && (
          <fieldset className="choices cards">
            <legend>{text(s.kind === "plugin" ? "wizard.pluginTemplates" : "wizard.templates")}</legend>
            {fitting.length === 0 && <p className="muted">{text("wizard.noStarter")}</p>}
            {fitting.map((st) => (
              <label key={st.id} className="choice card">
                <input
                  type="radio"
                  name="starter"
                  value={st.id}
                  checked={s.starterId === st.id}
                  onChange={() => dispatch({ type: "setStarter", starterId: st.id })}
                />
                {s.kind !== "plugin" && (
                  // The starter as the canvas renders it: a picture, not a page to use.
                  <span className="starter-thumb" aria-hidden="true">
                    <iframe
                      src={`/starter-preview/${encodeURIComponent(st.id)}/`}
                      tabIndex={-1}
                      loading="lazy"
                      sandbox=""
                      title=""
                    />
                  </span>
                )}
                <strong>{st.name}</strong>
                <small className="muted">{st.description}</small>
              </label>
            ))}
          </fieldset>
        )}

        {s.step === "folder" && browser && (
          <label className="field">
            <span>{text("wizard.fullFolder")}</span>
            <input
              autoFocus
              value={s.parentDir}
              spellCheck={false}
              onChange={(e) => dispatch({ type: "setFolder", parentDir: e.target.value.trim() })}
              placeholder="/home/you/Sites"
            />
            <small className="muted">
              {preview.dir ? <>{text("wizard.creates", { folder: preview.dir })} </> : null}
              {text("wizard.typedFolderHelp")}
            </small>
          </label>
        )}

        {s.step === "folder" && !browser && (
          <div className="field">
            <span>{text("wizard.step.folder")}</span>
            <div className="row-inline">
              <button type="button" onClick={chooseFolder}>
                {text(s.parentDir ? "wizard.changeFolder" : "wizard.chooseFolder")}
              </button>
              <code>{preview.dir || text("wizard.noFolder")}</code>
            </div>
            <small className="muted">{text("wizard.nativeFolderHelp")}</small>
          </div>
        )}

        {error && (
          <p className="banner error" role="alert">
            {error}
          </p>
        )}

        <div className="actions">
          <button type="button" onClick={props.onCancel}>
            {text("common.cancel")}
          </button>
          {s.step !== "kind" && (
            <button type="button" onClick={() => dispatch({ type: "back" })}>
              {text("common.back")}
            </button>
          )}
          <button type="submit" className="primary" disabled={!ready || busy}>
            {text(last ? (busy ? "wizard.creating" : "wizard.create") : "common.next")}
          </button>
        </div>
      </form>
    </section>
  );
}
