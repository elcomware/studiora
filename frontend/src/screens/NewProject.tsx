import { useEffect, useReducer, useState } from "react";
import { Desktop, errorMessage, type KindOption, type StarterInfo, type TargetInfo } from "../api";
import { shell } from "../shell";
import { canAdvance, defaultStarter, initialWizard, steps, wizardReducer, type Kind, type WizardState } from "../wizard";
import type { Kind as ProjectKind } from "../../bindings/studiora/internal/domain/project/models";

const titles = { kind: "What", name: "Name", target: "CMS", starter: "Starting point", folder: "Location" } as const;

const request = (s: WizardState) => ({
  kind: s.kind as ProjectKind,
  name: s.name,
  target: s.target,
  starterId: s.starterId,
  parentDir: s.parentDir,
});

export function NewProject(props: { onCancel: () => void; onCreated: (dir: string) => void }) {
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
      const dir = await Desktop.ChooseFolder("Where should the project folder go?");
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
      <ol className="steps" aria-label="New project steps">
        {steps.map((st) => (
          <li key={st} aria-current={st === s.step ? "step" : undefined}>
            {titles[st]}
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
            <legend>What are you building?</legend>
            {kinds.map((k) => (
              <label key={k.id} className="choice card">
                <input
                  type="radio"
                  name="kind"
                  value={k.id}
                  checked={s.kind === k.id}
                  onChange={() => dispatch({ type: "setKind", kind: k.id as Kind })}
                />
                <strong>{k.name}</strong>
                <small className="muted">{k.description}</small>
              </label>
            ))}
          </fieldset>
        )}

        {s.step === "name" && (
          <label className="field">
            <span>Project name</span>
            <input
              autoFocus
              value={s.name}
              maxLength={80}
              onChange={(e) => dispatch({ type: "setName", name: e.target.value })}
              placeholder="Acme Bakery"
            />
            {preview.slug && <small className="muted">Folder and slug: {preview.slug}</small>}
          </label>
        )}

        {s.step === "target" && (
          <fieldset className="choices">
            <legend>Which CMS is it for?</legend>
            <p className="muted hint">
              {portable
                ? "This is the project's home: its live preview runs on it. The design can still be exported to any other available CMS later."
                : "Plugins are code written for one CMS and stay with it."}
            </p>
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
                  {!available && <small className="badge">Coming in {t.milestone}</small>}
                  {available && t.live && <small className="badge ok">Live preview</small>}
                </label>
              );
            })}
          </fieldset>
        )}

        {s.step === "starter" && (
          <fieldset className="choices cards">
            <legend>{s.kind === "plugin" ? "Start the plugin from" : "Start from a template or blank"}</legend>
            {fitting.length === 0 && <p className="muted">No starter fits this kind of project on this CMS yet.</p>}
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
            <span>Location (full path of an existing folder)</span>
            <input
              autoFocus
              value={s.parentDir}
              spellCheck={false}
              onChange={(e) => dispatch({ type: "setFolder", parentDir: e.target.value.trim() })}
              placeholder="/home/you/Sites"
            />
            <small className="muted">
              {preview.dir ? (
                <>
                  Creates <code>{preview.dir}</code>.{" "}
                </>
              ) : null}
              The browser cannot show your folders, so type the path. Existing folders are never overwritten. Local CMS data stays
              inside the project's hidden .studiora folder.
            </small>
          </label>
        )}

        {s.step === "folder" && !browser && (
          <div className="field">
            <span>Location</span>
            <div className="row-inline">
              <button type="button" onClick={chooseFolder}>
                {s.parentDir ? "Change folder…" : "Choose folder…"}
              </button>
              <code>{preview.dir || "No folder chosen"}</code>
            </div>
            <small className="muted">
              A new folder named after the project is created here. Existing folders are never overwritten. Local CMS data stays
              inside the project's hidden .studiora folder.
            </small>
          </div>
        )}

        {error && (
          <p className="banner error" role="alert">
            {error}
          </p>
        )}

        <div className="actions">
          <button type="button" onClick={props.onCancel}>
            Cancel
          </button>
          {s.step !== "kind" && (
            <button type="button" onClick={() => dispatch({ type: "back" })}>
              Back
            </button>
          )}
          <button type="submit" className="primary" disabled={!ready || busy}>
            {last ? (busy ? "Creating…" : "Create project") : "Next"}
          </button>
        </div>
      </form>
    </section>
  );
}
