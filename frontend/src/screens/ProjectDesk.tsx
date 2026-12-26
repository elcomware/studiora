import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Desktop, type AddOnsState, type RecentEntry } from "../api";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "../studio/icons";
import { interfaceLocales, isInterfaceLocale } from "../i18n/messages";
import { setPrefs } from "../prefs";
import { ProjectCover } from "./ProjectCover";
import brandLogo from "../assets/studiora-logo.png";
import "./launcher-welcome.css";

const Welcome = lazy(() => import("./Welcome"));
const Starters = lazy(() => import("./Starters"));
const NewProject = lazy(() => import("./NewProject"));
const ProjectPanel = lazy(() => import("./ProjectPanel"));
const PrefsDialog = lazy(() => import("../PrefsDialog"));
const AddOnsDialog = lazy(() => import("../AddOnsDialog"));
const AddOnsNotice = lazy(() => import("../AddOnsNotice"));

export type DeskView = { kind: "home" } | { kind: "projects" } | { kind: "starters" } | { kind: "new"; starter?: string } |
  { kind: "project"; dir: string };

export default function ProjectDesk({ view, setView, recent, error, setError, onOpenExisting, onResume,
  onCreated, onOpenStudio, onForget }: {
  view: DeskView; setView: (view: DeskView) => void; recent: RecentEntry[];
  error: string; setError: (error: string) => void; onOpenExisting: () => void;
  onResume: (dir: string) => Promise<void>; onCreated: (dir: string) => void;
  onOpenStudio: (dir: string) => void; onForget: (dir: string) => Promise<void>;
}) {
  const { text, locale, date } = useText();
  const fr = locale === "fr";
  const [filter, setFilter] = useState("");
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [addOns, setAddOns] = useState<AddOnsState | null>(null);
  const [addOnsOpen, setAddOnsOpen] = useState(false);
  // Add-ons can bring starters, so a change of add-ons lists them again.
  const packs = (addOns?.addOns ?? []).map((item) => `${item.id} ${item.version}`).join();
  // Without an answer the button stays away; the rest works as before.
  useEffect(() => { void Desktop.AddOns().then(setAddOns, () => undefined); }, []);
  const focusDetailsOnMobile = useRef(false);
  const shownDir = view.kind === "project" ? view.dir : "";
  const detailsRef = useCallback((element: HTMLDivElement | null) => {
    if (!element || !shownDir || !focusDetailsOnMobile.current) return;
    focusDetailsOnMobile.current = false;
    element.scrollIntoView({ block: "nearest" });
    element.focus({ preventScroll: true });
  }, [shownDir]);

  function selectProject(dir: string) {
    focusDetailsOnMobile.current = dir !== shownDir && window.matchMedia("(max-width: 760px)").matches;
    setView({ kind: "project", dir });
  }
  const projectsView = view.kind === "projects" || view.kind === "project";
  const projectsLabel = fr ? "Mes projets" : "My projects";
  const filterLabel = fr ? "Rechercher un projet" : "Find projects";
  const match = filter.trim().toLocaleLowerCase(locale);
  const displayedProjects = recent.filter(({ name, dir }) => !match ||
    `${name} ${dir}`.toLocaleLowerCase(locale).includes(match));

  return (
    <div className="shell project-desk" data-view={view.kind}>
      <aside className="sidebar">
        <div className="brand"><img src={brandLogo} alt="Studiora" height={22} /></div>
        <nav aria-label={fr ? "Espace des projets" : "Project workspace"} className="desk-nav">
          <span className="desk-kicker">{fr ? "ESPACE PROJETS" : "PROJECT DESK"}</span>
          <button type="button" aria-current={view.kind === "home" ? "page" : undefined} onClick={() => {
            setError(""); setFilter(""); setView({ kind: "home" });
          }}><Icon name="page" size={16} />{fr ? "Accueil" : "Home"}</button>
          <button type="button" aria-current={projectsView ? "page" : undefined} onClick={() => {
            setError(""); setFilter(""); setView({ kind: "projects" });
          }}><Icon name="library" size={16} />{projectsLabel}</button>
          <button type="button" aria-current={view.kind === "starters" ? "page" : undefined} onClick={() => {
            setError(""); setView({ kind: "starters" });
          }}><Icon name="template" size={16} />{fr ? "Modèles" : "Starters"}</button>
          <button type="button" aria-current={view.kind === "new" ? "page" : undefined} onClick={() => {
            setError(""); setView({ kind: "new" });
          }}><Icon name="new" size={16} />{text("project.new")}</button>
          <button type="button" onClick={onOpenExisting}><Icon name="open" size={16} />{text("project.openFolder")}</button>
        </nav>
        <div className="desk-preferences">
          <label htmlFor="desk-locale">{text("prefs.locale")}</label>
          <select id="desk-locale" value={locale} onChange={(event) => {
            const next = event.target.value;
            if (isInterfaceLocale(next)) setPrefs({ interfaceLocale: next });
          }}>
            {Object.entries(interfaceLocales).map(([id, info]) => <option key={id} value={id} lang={id}>{info.label}</option>)}
          </select>
          {addOns?.available && <button type="button" onClick={() => setAddOnsOpen(true)}><Icon name="star" size={16} />{fr ? "Extensions" : "Add-ons"}</button>}
          <button type="button" onClick={() => setPrefsOpen(true)}><Icon name="settings" size={16} />{text("prefs.title")}</button>
        </div>
      </aside>

      <main className="content">
        {error && <div className="banner error" role="alert">{error}</div>}
        {addOns?.licences?.some((licence) => licence.notice) && <Suspense fallback={null}><AddOnsNotice state={addOns} onOpen={() => setAddOnsOpen(true)} /></Suspense>}
        <Suspense fallback={<p role="status" className="muted">{text("project.loading")}</p>}>
          {view.kind === "home" && <Welcome key={packs}
            recent={recent}
            onStart={(starter) => setView({ kind: "new", starter })}
            onStarters={() => setView({ kind: "starters" })}
            onResume={onResume}
          />}
          {view.kind === "starters" && <Starters key={packs} onStart={(starter) => setView({ kind: "new", starter })} />}
          {view.kind === "new" && <NewProject
            startingStarter={view.starter}
            recent={recent}
            onCancel={() => setView({ kind: "home" })}
            onCreated={onCreated}
          />}
          {projectsView && <section className="desk-projects" aria-labelledby="desk-projects-title">
            <header className="desk-projects-header">
              <span className="desk-kicker">{fr ? "BIBLIOTHÈQUE" : "LIBRARY"}</span>
              <h1 id="desk-projects-title">{projectsLabel}</h1>
              <p>{fr ? "Retrouvez vos projets récemment ouverts." : "Find your recently opened projects."}</p>
              {!!recent.length && <label className="desk-filter">
                <Icon name="search" size={17} />
                <input type="search" aria-label={filterLabel} placeholder={filterLabel}
                  value={filter} onChange={(event) => setFilter(event.target.value)} />
              </label>}
            </header>
            <div className="desk-library-grid">
              <div className="desk-library-list">
                {displayedProjects.length ? <ul className="desk-card-grid">
                  {displayedProjects.map((item) => <li key={item.dir}>
                    <button type="button" className="desk-project-card"
                      aria-current={view.kind === "project" && view.dir === item.dir ? "true" : undefined}
                      onClick={() => selectProject(item.dir)}>
                      <ProjectCover dir={item.dir} />
                      <span className="desk-project-copy"><strong>{item.name}</strong><small title={item.dir}>{item.dir}</small></span>
                      {Number.isFinite(Date.parse(item.openedAt)) && <time dateTime={item.openedAt}>{date.format(new Date(item.openedAt))}</time>}
                    </button>
                  </li>)}
                </ul> : <p className="desk-empty">{recent.length ?
                  (fr ? "Aucun projet ne correspond à cette recherche." : "No projects match that search.") : text("project.none")}</p>}
              </div>
              {view.kind === "project" && <div className="desk-project-details" role="region" tabIndex={-1} ref={detailsRef}
                aria-label={fr ? "Détails du projet" : "Project details"}>
                <ProjectPanel key={view.dir} dir={view.dir} onOpenStudio={onOpenStudio}
                  onForget={() => { void onForget(view.dir); }} />
              </div>}
            </div>
          </section>}
        </Suspense>
      </main>
      {prefsOpen && <Suspense fallback={null}><PrefsDialog onClose={() => setPrefsOpen(false)} /></Suspense>}
      {addOnsOpen && addOns && <Suspense fallback={null}><AddOnsDialog state={addOns} onState={setAddOns} onClose={() => setAddOnsOpen(false)} /></Suspense>}
    </div>
  );
}
