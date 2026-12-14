import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";

// The canvas shows the saved design rendered by the HTML target, served
// same-origin at /preview/<project>/… with data-studiora marks on every
// node. Clicking selects the innermost marked element; links never
// navigate. The preview page itself runs no script (its CSP forbids it):
// all behaviour is attached from here.

const overlayCSS = `
[data-studiora] { cursor: pointer; }
[data-studiora]:hover { outline: 1px dashed #3858e9; outline-offset: 1px; }
[data-studiora-selected] { outline: 2px solid #3858e9 !important; outline-offset: 2px; }
[data-studiora-issue] { outline: 2px solid #dc2626 !important; outline-offset: 2px; }
`;

export function Canvas(props: {
  src: string;
  selected: string;
  issuePaths: string[];
  // width is the device width the page is laid out at; when the stage is
  // narrower the page is scaled down to fit, so desktop styles (1024px and
  // up) show as they will on a desktop.
  width: number;
  onSelect: (path: string) => void;
  // Rulers along the top and left, in the page's own pixels; guides are
  // lines at page positions (x from the left, y from the top of the page),
  // added by clicking a ruler, moved by dragging, removed by double-click.
  rulers?: boolean;
  showGuides?: boolean;
  guides?: Guides;
  onGuides?: (g: Guides) => void;
  // rtl shows the page right to left (atlas Preview RTL) without changing
  // the design: the canvas page's own direction comes back when it is off.
  rtl?: boolean;
}) {
  const { text } = useText();
  const frame = useRef<HTMLIFrameElement>(null);
  const onSelect = useRef(props.onSelect);
  onSelect.current = props.onSelect;

  const mark = () => {
    const doc = frame.current?.contentDocument;
    if (!doc) return;
    doc.querySelectorAll("[data-studiora-selected],[data-studiora-issue]").forEach((el) => {
      el.removeAttribute("data-studiora-selected");
      el.removeAttribute("data-studiora-issue");
    });
    for (const p of props.issuePaths)
      doc.querySelector(`[data-studiora="${CSS.escape(p)}"]`)?.setAttribute("data-studiora-issue", "");
    if (props.selected) {
      const el = doc.querySelector(`[data-studiora="${CSS.escape(props.selected)}"]`);
      el?.setAttribute("data-studiora-selected", "");
      el?.scrollIntoView({ block: "nearest" });
    }
  };

  useEffect(mark, [props.selected, props.issuePaths]); // eslint-disable-line react-hooks/exhaustive-deps

  const direction = () => {
    const root = frame.current?.contentDocument?.documentElement;
    if (!root) return;
    if (!root.hasAttribute("data-studiora-dir")) root.setAttribute("data-studiora-dir", root.getAttribute("dir") ?? "");
    const own = root.getAttribute("data-studiora-dir") ?? "";
    if (props.rtl) root.setAttribute("dir", "rtl");
    else if (own) root.setAttribute("dir", own);
    else root.removeAttribute("dir");
  };
  useEffect(direction, [props.rtl]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reload the canvas in place. Changing the iframe's src would add a
  // browser-history entry per save, and Back would step through canvas
  // versions instead of leaving Studio.
  const initialSrc = useRef(props.src);
  useEffect(() => {
    const win = frame.current?.contentWindow;
    if (!win) return;
    const want = new URL(props.src, window.location.href).href;
    if (win.location.href !== want) win.location.replace(want);
  }, [props.src]);

  const [scrollY, setScrollY] = useState(0);
  const [pageHeight, setPageHeight] = useState(0);
  // attach wires a canvas document once: as soon as it is parsed, not at
  // load (which waits for every image), so a click on a page that is
  // already visible is never lost, nor followed as a link.
  const attached = useRef<Document | null>(null);
  useEffect(() => {
    let id = 0;
    const watch = () => {
      const doc = frame.current?.contentDocument;
      if (doc && doc !== attached.current && doc.readyState !== "loading" && doc.URL !== "about:blank") attach();
      id = requestAnimationFrame(watch);
    };
    id = requestAnimationFrame(watch);
    return () => cancelAnimationFrame(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  function attach() {
    const doc = frame.current?.contentDocument;
    if (!doc || doc === attached.current) return;
    attached.current = doc;
    const win = frame.current?.contentWindow;
    const track = () => {
      setScrollY(win?.scrollY ?? 0);
      setPageHeight(doc.documentElement.scrollHeight);
    };
    win?.addEventListener("scroll", track, { passive: true });
    track();
    direction();
    const style = doc.createElement("style");
    style.textContent = overlayCSS;
    doc.head.appendChild(style);
    doc.addEventListener(
      "click",
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        const el = (e.target as Element | null)?.closest?.("[data-studiora]");
        onSelect.current(el?.getAttribute("data-studiora") ?? "");
      },
      true,
    );
    mark();
  }

  const stage = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const measure = () => {
      const cs = getComputedStyle(el);
      const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
      const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
      setRoom({ w: el.clientWidth - padX, h: el.clientHeight - padY });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const scale = room.w > 0 ? Math.min(1, room.w / props.width) : 1;
  const viewH = room.h > 0 ? room.h / scale : 0;
  const guides = props.guides ?? { x: [], y: [] };
  const setGuides = (g: Guides) => props.onGuides?.(g);
  return (
    <div className={props.rulers ? "canvas-stage with-rulers" : "canvas-stage"} ref={stage}>
      <div className="canvas-fit" style={{ width: props.width * scale }}>
        {props.rulers && (
          <>
            <Ruler
              axis="x"
              length={props.width * scale}
              scale={scale}
              start={0}
              onPick={(x) => setGuides({ ...guides, x: [...guides.x, x] })}
            />
            <Ruler
              axis="y"
              length={room.h}
              scale={scale}
              start={scrollY}
              onPick={(y) => setGuides({ ...guides, y: [...guides.y, y] })}
            />
            <span className="ruler-corner" title={text("canvas.pixels")}>
              px
            </span>
          </>
        )}
        {props.showGuides && (
          <div className="guides" data-page-height={pageHeight}>
            {guides.x.map((x, i) => (
              <Guide
                key={`x${i}`}
                axis="x"
                at={x}
                pos={x * scale}
                scale={scale}
                onMove={(v) => setGuides({ ...guides, x: guides.x.map((g, j) => (j === i ? v : g)) })}
                onRemove={() => setGuides({ ...guides, x: guides.x.filter((_, j) => j !== i) })}
              />
            ))}
            {guides.y.map((y, i) =>
              y < scrollY || y > scrollY + viewH ? null : (
                <Guide
                  key={`y${i}`}
                  axis="y"
                  at={y}
                  pos={(y - scrollY) * scale}
                  scale={scale}
                  onMove={(v) => setGuides({ ...guides, y: guides.y.map((g, j) => (j === i ? v : g)) })}
                  onRemove={() => setGuides({ ...guides, y: guides.y.filter((_, j) => j !== i) })}
                />
              ),
            )}
          </div>
        )}
        <iframe
          ref={frame}
          className="canvas"
          title={text("canvas.label")}
          src={initialSrc.current}
          onLoad={attach}
          data-scale={scale.toFixed(3)}
          style={{
            width: props.width,
            height: room.h > 0 ? room.h / scale : "100%",
            transform: scale < 1 ? `scale(${scale})` : undefined,
          }}
        />
      </div>
    </div>
  );
}

export type Guides = { x: number[]; y: number[] };

// Ruler draws ticks every 10 page pixels (every 50 when zoomed far out) and
// a number every 100. Clicking it adds a guide at that page position.
function Ruler(props: { axis: "x" | "y"; length: number; scale: number; start: number; onPick: (v: number) => void }) {
  const { text, number } = useText();
  const { axis, length, scale, start } = props;
  const step = scale * 10 >= 4 ? 10 : 50;
  const ticks: { v: number; at: number }[] = [];
  for (let v = Math.ceil(start / step) * step; (v - start) * scale <= length; v += step)
    ticks.push({ v, at: (v - start) * scale });
  const x = axis === "x";
  return (
    <svg
      className={`ruler ruler-${axis}`}
      role="slider"
      aria-label={text(x ? "canvas.horizontal" : "canvas.vertical")}
      aria-valuenow={Math.round(start)}
      width={x ? length : 18}
      height={x ? 18 : length}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const px = x ? e.clientX - r.left : e.clientY - r.top;
        props.onPick(Math.round(start + px / scale));
      }}
    >
      {ticks.map(({ v, at }) => {
        const major = v % 100 === 0;
        const len = major ? 18 : v % 50 === 0 ? 8 : 4;
        return (
          <g key={v}>
            {x ? <line x1={at} x2={at} y1={18 - len} y2={18} /> : <line y1={at} y2={at} x1={18 - len} x2={18} />}
            {major &&
              (x ? (
                <text x={at + 3} y={9}>
                  {number.format(v)}
                </text>
              ) : (
                <text x={9} y={at + 3} transform={`rotate(-90 9 ${at + 3})`}>
                  {number.format(v)}
                </text>
              ))}
          </g>
        );
      })}
    </svg>
  );
}

function Guide(props: {
  axis: "x" | "y";
  at: number;
  pos: number;
  scale: number;
  onMove: (v: number) => void;
  onRemove: () => void;
}) {
  const { text, number } = useText();
  const x = props.axis === "x";
  return (
    <div
      className={`guide guide-${props.axis}`}
      style={x ? { left: props.pos - 2 } : { top: props.pos - 2 }}
      title={text("canvas.guide", { axis: props.axis, position: number.format(props.at) })}
      data-guide={`${props.axis}:${props.at}`}
      onDoubleClick={props.onRemove}
      onPointerDown={(e) => {
        const el = e.currentTarget;
        el.setPointerCapture(e.pointerId);
        const from = x ? e.clientX : e.clientY;
        const at = props.at;
        const move = (m: PointerEvent) =>
          props.onMove(Math.max(0, Math.round(at + ((x ? m.clientX : m.clientY) - from) / props.scale)));
        const up = () => {
          el.removeEventListener("pointermove", move);
          el.removeEventListener("pointerup", up);
        };
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerup", up);
      }}
    />
  );
}
