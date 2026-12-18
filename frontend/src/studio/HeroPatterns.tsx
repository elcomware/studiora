import { useLayoutEffect, useRef, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { assetRef, useAssetsContext } from "./assets";
import type { DNode, Doc } from "./doc";
import { heroDestination, heroPatternIds, heroSecondaryDestinations, makeHeroPattern, type HeroExtras, type HeroPatternId } from "./heroPatternModel";
import { HeroExtrasFields } from "./HeroExtrasFields";
import { Icon } from "./icons";
import "./hero-patterns.css";

const still = new URL("./hero-media/cinematic-still.webp", import.meta.url).href;
const artwork = new URL("./hero-media/split-architectural-study.webp", import.meta.url).href;
const motion = new URL("./hero-media/cinematic-motion.webm", import.meta.url).href;
const media = {
  still: { url: still, name: "studiora-hero-cinematic-still.webp", type: "image/webp" },
  artwork: { url: artwork, name: "studiora-hero-split-study.webp", type: "image/webp" },
  motion: { url: motion, name: "studiora-hero-cinematic-motion.webm", type: "video/webm" },
} as const;
type Media = keyof typeof media;
const previews = {
  cinematic: { title: "heroes.cinematic", description: "heroes.cinematicHint", artwork: still, icon: "video", poster: "still" },
  split: { title: "heroes.split", description: "heroes.splitHint", artwork, icon: "columns", poster: "artwork" },
  editorial: { title: "heroes.editorial", description: "heroes.editorialHint", artwork: "", icon: "paragraph", poster: null },
  centered: { title: "heroes.centered", description: "heroes.centeredHint", artwork: still, icon: "image", poster: "still" },
  statement: { title: "heroes.statement", description: "heroes.statementHint", artwork: "", icon: "columns", poster: null },
} as const;

export function HeroPatterns({ doc, pageId, onChoose }: { doc: Doc; pageId: string; onChoose: (node: DNode) => void }) {
  const { text } = useText();
  const assets = useAssetsContext();
  const [current, setCurrent] = useState<HeroPatternId | null>(null);
  const [failed, setFailed] = useState(false);
  const [extras, setExtras] = useState<HeroExtras>({});
  const destinations = heroSecondaryDestinations(doc, pageId);
  const validSecondary = !extras.secondaryPage || destinations.some(page => page.id === extras.secondaryPage);
  const waiting = useRef(false);
  const alive = useRef(false);
  const savedMedia = useRef<Partial<Record<Media, string>>>({});
  const controller = useRef<AbortController>();
  const latest = useRef({ doc, pageId, onChoose });
  useLayoutEffect(() => {
    latest.current = { doc, pageId, onChoose };
  });
  useLayoutEffect(() => {
    alive.current = true;
    return () => { alive.current = false; controller.current?.abort(); };
  }, []);

  async function choose(id: HeroPatternId) {
    if (waiting.current || !validSecondary) return;
    waiting.current = true;
    setCurrent(id);
    setFailed(false);
    const request = new AbortController();
    controller.current = request;
    const intendedPage = pageId;
    const intendedExtras = extras;
    const prepare = async (key: Media) => {
      const existing = savedMedia.current[key];
      if (existing) return { ref: existing } as const;
      const { url, name, type } = media[key];
      const response = await fetch(url, { signal: request.signal });
      if (!response.ok) throw new Error("Unavailable pattern media");
      const blob = await response.blob();
      return { file: new File([blob], name, { type }) } as const;
    };
    const add = async (key: Media, prepared: Awaited<ReturnType<typeof prepare>>) => {
      if (prepared.ref !== undefined) return prepared.ref;
      if (request.signal.aborted) throw new Error("Pattern closed");
      const stored = await assets?.upload(prepared.file);
      if (!stored) throw new Error("Unavailable project media");
      const ref = assetRef(stored.name);
      savedMedia.current[key] = ref;
      return ref;
    };
    try {
      // Finish loading all bundled media before the first project write.
      // Asset writes remain sequential and the design is committed once.
      const key = previews[id].poster;
      const posterFile = key ? await prepare(key) : undefined;
      const videoFile = id === "cinematic" ? await prepare("motion") : undefined;
      if (!alive.current || latest.current.pageId !== intendedPage) return;
      const poster = key && posterFile ? await add(key, posterFile) : undefined;
      if (!alive.current) return;
      const video = videoFile ? await add("motion", videoFile) : undefined;
      const target = latest.current;
      if (!alive.current || target.pageId !== intendedPage) return;
      if (intendedExtras.secondaryPage && !heroSecondaryDestinations(target.doc, intendedPage)
        .some(page => page.id === intendedExtras.secondaryPage)) return;
      target.onChoose(makeHeroPattern(id, target.doc, intendedPage, { poster, video }, intendedExtras));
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
      {heroPatternIds.map((id) => {
        const item = previews[id];
        return <li key={id}>
          <button
            type="button"
            className="hero-pattern-choice"
            data-hero-pattern={id}
            disabled={!validSecondary || (current !== null && current !== id) || (item.poster !== null && !assets)}
            aria-disabled={current === id || undefined}
            onClick={() => { void choose(id); }}
          >
            <span className={`hero-pattern-art is-${id}`} aria-hidden="true">
              {item.artwork && <img src={item.artwork} alt="" />}
              <span className="hero-pattern-wire">
                <span className="hero-pattern-wire-overline" />
                <span className="hero-pattern-wire-heading" />
                <span className="hero-pattern-wire-body" />
                <span className="hero-pattern-wire-action" />
              </span>
            </span>
            <span className="hero-pattern-caption">
              <strong><Icon name={item.icon} size={16} />{text(item.title)}</strong>
              <span>{text(item.description)}</span>
            </span>
          </button>
        </li>;
      })}
    </ul>
    {current && <p className="hero-pattern-feedback" role="status">{text("heroes.preparing")}</p>}
    {failed && <p className="banner error small hero-pattern-feedback" role="alert">{text("heroes.mediaError")}</p>}
  </div>;
}

export default HeroPatterns;
