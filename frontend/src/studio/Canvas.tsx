import { useEffect, useLayoutEffect, useRef, useState } from "react";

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
}) {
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

  function attach() {
    const doc = frame.current?.contentDocument;
    if (!doc) return;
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
  return (
    <div className="canvas-stage" ref={stage}>
      <div className="canvas-fit" style={{ width: props.width * scale }}>
        <iframe
          ref={frame}
          className="canvas"
          title="Design canvas"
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
