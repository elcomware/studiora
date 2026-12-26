import { useLayoutEffect, useRef, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { assetRef, useAssetsContext } from "./assets";
import type { DNode, Doc } from "./doc";
import { useDesigns, type HeroPattern } from "./designPack";
import { DesignsNotHere } from "./DesignsNotHere";
import { heroDestination, heroSecondaryDestinations, type HeroExtras } from "./heroDestinations";
import { HeroExtrasFields } from "./HeroExtrasFields";
import { Icon } from "./icons";
import "./hero-patterns.css";

type Choice = { doc: Doc; pageId: string; onChoose: (node: DNode) => void };

export default function HeroPatterns({ onSeePlans, ...choice }: Choice & { onSeePlans: () => void }) {
  const designs = useDesigns();
  return designs.state === "ready" ? <Gallery {...choice} patterns={designs.pack.heroes} />
    : <DesignsNotHere what="heroes" state={designs.state} onSeePlans={onSeePlans} />;
}

function Gallery({ patterns, doc, pageId, onChoose }: Choice & { patterns: HeroPattern[] }) {
  const { text, locale } = useText();
  const assets = useAssetsContext();
  const [current, setCurrent] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [extras, setExtras] = useState<HeroExtras>({});
  const destinations = heroSecondaryDestinations(doc, pageId);
  const validSecondary = !extras.secondaryPage || destinations.some(page => page.id === extras.secondaryPage);
  const waiting = useRef(false);
  const alive = useRef(false);
  const savedMedia = useRef<Record<string, string>>({});
  const controller = useRef<AbortController>();
  const latest = useRef({ doc, pageId, onChoose });
  useLayoutEffect(() => {
    latest.current = { doc, pageId, onChoose };
  });
  useLayoutEffect(() => {
    alive.current = true;
    return () => { alive.current = false; controller.current?.abort(); };
  }, []);

  async function choose({ id, files, make }: HeroPattern) {
    if (waiting.current || !validSecondary) return;
    waiting.current = true;
    setCurrent(id);
    setFailed(false);
    const request = new AbortController();
    controller.current = request;
    const intendedPage = pageId;
    const intendedExtras = extras;
    const prepare = async ({ key, url, name, type }: HeroPattern["files"][number]) => {
      if (savedMedia.current[key]) return { key };
      const response = await fetch(url, { signal: request.signal });
      if (!response.ok) throw new Error("Unavailable pattern media");
      const blob = await response.blob();
      return { key, file: new File([blob], name, { type }) };
    };
    const add = async ({ key, file }: Awaited<ReturnType<typeof prepare>>) => {
      if (!file) return;
      if (request.signal.aborted) throw new Error("Pattern closed");
      const stored = await assets?.upload(file);
      if (!stored) throw new Error("Unavailable project media");
      savedMedia.current[key] = assetRef(stored.name);
    };
    try {
      // Finish loading all bundled media before the first project write.
      // Asset writes remain sequential and the design is committed once.
      const prepared = [];
      for (const file of files) prepared.push(await prepare(file));
      if (!alive.current || latest.current.pageId !== intendedPage) return;
      for (const file of prepared) {
        await add(file);
        if (!alive.current) return;
      }
      const target = latest.current;
      if (!alive.current || target.pageId !== intendedPage) return;
      if (intendedExtras.secondaryPage && !heroSecondaryDestinations(target.doc, intendedPage)
        .some(page => page.id === intendedExtras.secondaryPage)) return;
      target.onChoose(make(target.doc, intendedPage, savedMedia.current, intendedExtras));
    } catch {
      if (alive.current) setFailed(true);
    } finally {
      waiting.current = false;
      if (alive.current) setCurrent(null);
    }
  }

  return <div className="hero-pattern-picker">
    <p className="hero-pattern-intro">{text("heroes.intro")}</p>
    {!heroDestination(doc, pageId) && <p className="hero-pattern-link-note">{text("heroes.linkHint")}</p>}
    <HeroExtrasFields value={extras} pages={destinations} disabled={current !== null} onChange={setExtras} />
    <ul className="hero-pattern-list" aria-busy={current !== null}>
      {patterns.map((item) => {
        const { id, files } = item;
        return <li key={id}>
          <button
            type="button"
            className="hero-pattern-choice"
            data-hero-pattern={id}
            disabled={!validSecondary || (current !== null && current !== id) || (files.length > 0 && !assets)}
            aria-disabled={current === id || undefined}
            onClick={() => { void choose(item); }}
          >
            <span className={`hero-pattern-art is-${item.look}`} aria-hidden="true">
              {files[0] && <img src={files[0].url} alt="" />}
              <span className="hero-pattern-wire">
                <span className="hero-pattern-wire-overline" />
                <span className="hero-pattern-wire-heading" />
                <span className="hero-pattern-wire-body" />
                <span className="hero-pattern-wire-action" />
              </span>
            </span>
            <span className="hero-pattern-caption">
              <strong><Icon name={item.icon} size={16} />{item.name[locale]}</strong>
              <span>{item.hint[locale]}</span>
            </span>
          </button>
        </li>;
      })}
    </ul>
    {current && <p className="hero-pattern-feedback" role="status">{text("heroes.preparing")}</p>}
    {failed && <p className="banner error small hero-pattern-feedback" role="alert">{text("heroes.mediaError")}</p>}
  </div>;
}
