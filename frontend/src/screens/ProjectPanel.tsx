import { useEffect, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Desktop, errorMessage, type StarterInfo, type Workspace } from "../api";
import { CmsLogo } from "../studio/CmsLogo";
import { SettingHelp } from "../studio/SettingHelp";
import { ProjectCover } from "./ProjectCover";
import { starterCopy } from "./starterCopy";

export default function ProjectPanel(props: { dir: string; onForget: () => void; onOpenStudio: (dir: string) => void }) {
  const { text, locale } = useText();
  const [ws, setWs] = useState<Workspace | null>(null);
  const [starters, setStarters] = useState<StarterInfo[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Desktop.LoadWorkspace(props.dir)
      .then(setWs)
      .catch((e) => setError(errorMessage(e)));
    // Only the starter's name depends on this; its ID stands in for it.
    Desktop.Starters().then((list) => setStarters(list ?? []), () => undefined);
  }, [props.dir]);

  async function openStudio() {
    setBusy(true);
    setError("");
    try {
      const sum = await Desktop.OpenStudio(props.dir);
      props.onOpenStudio(sum.dir);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  if (!ws) {
    return error ? (
      <div className="panel">
        <p className="banner error" role="alert">
          {error}
        </p>
        <button onClick={props.onForget}>{text("project.removeRecent")}</button>
      </div>
    ) : (
      <p className="muted">{text("project.loading")}</p>
    );
  }

  const m = ws.manifest;
  const starter = starters.find((item) => item.id === m.starter.id);
  const home = ws.targets?.find((t) => t.home);
  const others = (ws.targets ?? []).filter((t) => !t.home && t.usable);
  const pins = Object.entries(m.pins ?? {})
    .map(([k, v]) => `${k} ${v}`)
    .join(" · ");
  return (
    <section className="panel">
      <ProjectCover dir={props.dir} />
      <header>
        <h1>{m.name}</h1>
        <p className="muted">
          <code>{ws.dir}</code>
        </p>
        <dl className="facts">
          <dt>{text("project.kindLabel")}</dt>
          <dd>{m.kind ? text(`project.kind.${m.kind}`) : "—"}</dd>
          <dt>{text("project.homeCMS")}</dt>
          <dd>
            <span className="cms-name"><CmsLogo id={m.target} size={22} />{home?.name ?? m.target}</span>
            {pins && <small className="muted project-pins">{pins}</small>}
          </dd>
          <dt>{text("project.otherCMS")}</dt>
          <dd>
            {others.length ? <span className="project-cms">{others.map((t) =>
              <span className="cms-name" key={t.id}><CmsLogo id={t.id} size={22} />{t.name}</span>)}</span> : <span className="muted">{text("project.onlyHome")}</span>}
          </dd>
          <dt>{text("project.slug")}</dt>
          <dd>{m.slug}</dd>
          <dt>{text("project.starter")}</dt>
          <dd>{starter ? starterCopy(locale, starter).name : m.starter.id}</dd>
        </dl>
      </header>

      <div className="actions desk-project-actions">
        <SettingHelp label={locale === "fr" ? "Aide à l’ouverture de Studio" : "Help with opening Studio"} help={text("project.studioHelp")}>
          <button type="button" className="primary" disabled={busy} onClick={openStudio}>
            {text(busy ? "project.opening" : "project.openStudio")}
          </button>
        </SettingHelp>
      </div>
      {error && (
        <p className="banner error" role="alert">
          {error}
        </p>
      )}

      <footer className="panel-footer">
        <button className="link" onClick={props.onForget}>
          {text("project.removeRecentKeep")}
        </button>
      </footer>
    </section>
  );
}
