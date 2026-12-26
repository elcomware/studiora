import { useEffect, useRef, useState } from "react";
import { Desktop } from "../api";
import { Icon, type IconName } from "../studio/icons";
import { updateCanvas, type CanvasMarkup } from "../studio/canvasDom";
import "./project-cover.css";

// A project's picture is its saved home page, drawn the way the editor's
// canvas draws it: the compiled markup and styles are placed into a scriptless
// same-origin frame. Loading that page by address instead lost its styles in
// the packaged WebView.
const pageWidth = 1280, pageHeight = 720;

type Loaded = { projectId: string; kind: string; frame?: CanvasMarkup | null };

// One render at a time, so a long list never competes with the interface.
let turn: Promise<unknown> = Promise.resolve();
function load(dir: string, wanted: () => boolean): Promise<Loaded | undefined> {
  const next = turn.then(() => wanted() ? Desktop.ProjectCover(dir) as Promise<Loaded> : undefined);
  turn = next.catch(() => undefined);
  return next;
}

const kindIcon: Record<string, IconName> = { site: "page", theme: "template", plugin: "part" };

function draw(doc: Document, frame: CanvasMarkup) {
  const still = doc.createElement("style");
  still.textContent = "html{overflow:hidden!important}*,::before,::after{animation:none!important;transition:none!important}";
  doc.head.append(still);
  const content = doc.createElement("template");
  content.innerHTML = frame.body;
  // Only what the picture shows is fetched, and nothing plays.
  content.content.querySelectorAll("img").forEach((image) => image.setAttribute("loading", "lazy"));
  content.content.querySelectorAll("video, audio").forEach((media) => {
    media.removeAttribute("autoplay");
    media.setAttribute("preload", media.hasAttribute("poster") ? "none" : "metadata");
  });
  updateCanvas(doc, { ...frame, body: content.innerHTML });
  if (frame.direction) doc.documentElement.dir = frame.direction;
  doc.body.setAttribute("inert", "");
}

export function ProjectCover({ dir }: { dir: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);
  const [size, setSize] = useState({ scale: 0, height: pageHeight });
  const [cover, setCover] = useState<Loaded>();
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const element = box.current!;
    const fit = new ResizeObserver(() => {
      const scale = element.clientWidth / pageWidth;
      setSize({ scale, height: Math.max(pageHeight, scale ? Math.ceil(element.clientHeight / scale) : 0) });
    });
    // Pages far outside the view are released again.
    const place = new IntersectionObserver(([entry]) => {
      setNear(entry.isIntersecting);
      if (!entry.isIntersecting) setDrawn(false);
    }, { rootMargin: "200px" });
    fit.observe(element);
    place.observe(element);
    return () => { fit.disconnect(); place.disconnect(); };
  }, []);

  useEffect(() => {
    if (!near || cover) return;
    let active = true;
    load(dir, () => active).then((result) => { if (active && result) setCover(result); }, () => undefined);
    return () => { active = false; };
  }, [near, cover, dir]);

  const frame = near ? cover?.frame : undefined;
  return <span className="project-cover" ref={box} aria-hidden="true" data-drawn={drawn || undefined}>
    {!drawn && <Icon name={kindIcon[cover?.kind ?? ""] ?? "page"} size={26} />}
    {cover && frame && size.scale > 0 && <iframe title="" tabIndex={-1} sandbox="allow-same-origin" scrolling="no"
      src={`/preview/${encodeURIComponent(cover.projectId)}/.studiora-canvas.html`}
      width={pageWidth} height={size.height} style={{ transform: `scale(${size.scale})` }}
      onLoad={(event) => {
        const doc = event.currentTarget.contentDocument;
        if (!doc?.body) return;
        draw(doc, frame);
        setDrawn(true);
      }} />}
  </span>;
}
