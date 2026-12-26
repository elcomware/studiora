import { guidePositions, layoutGuidePreset, type LayoutGuideMargins } from "./layoutGuide";
import { ColumnPairHandles } from "./ColumnPairHandles";
import type { GapInsertion } from "./sectionGap";
import type { PairPlan } from "./columnPairResize";
import type { BoxResize } from "./boxResizeGeometry";
import { previewStyleDevice, styleKey, type PreviewDevice } from "./styles";
import { canChangeListLevel, type ListLevelDirection } from "./listEditing";
import { unfinishedMediaMessage } from "./unfinishedMedia";
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { getNode, rowOf, setProp, wordTokens, type Doc, type PostView } from "./doc";
import type { RowSide } from "./adjacentRows";
import { columnInsertionAvailability, columnSelectionAt, type ColumnSide } from "./columnSelection";
import { frameViewportPoint, needsHostCanvasInput, toolPlace } from "./canvasCoordinates";
import { watchGridGapGuides, type GridGapAxis } from "./gridGapGuides";
import { settleDisclosures, settleTabs, updateCanvas, type CanvasMarkup } from "./canvasDom";
import { latestWork, type Work } from "./canvasWork";
import { canvasPayload, type CanvasDraft } from "./canvasDraft";
import { measureElement, type RenderedElement } from "./measurements";
import { usesItemMargin } from "./spacingModel";
import { canvasHit } from "./canvasHit";
import type { DragMove } from "./dragMove";
import "./canvas-view.css";
import { CanvasWritingTools, useCanvasWriting, type CanvasTextCommand } from "./canvasWriting";
import { copyElement, readCopy, type Words } from "./canvasCopy";
import { pageWords } from "./translations";
import { onWritingKey } from "./writingKeys";
import type { Command } from "./Ribbon";
import { createPortal } from "react-dom";
import { CanvasActions, CanvasContextMenu, ColumnEdgeActions, type CanvasContext } from "./CanvasActions";

import CanvasContentActions from "./EmptyCanvasActions";
import { addCanvasContent, canvasContentTarget } from "./emptyCanvasContent";
import type { GridSpanRequest } from "./gridSpanEdit";

const SectionGapAction = lazy(() => import("./SectionGapAction"));
const BoxResizeHandles = lazy(() => import("./BoxResizeHandles"));
const ImageResizeHandles = lazy(() => import("./ImageResizeHandles"));
// Gallery photos follow the gallery's own columns and crops.
const inGallery = (design: Doc, path: string) =>
  !!getNode(design, path.split("/").slice(0, -2).join("/"))?.props?.galleryLayout;
const GridSpanHandle = lazy(() => import("./GridSpanHandle"));
const GridSpanDialog = lazy(() => import("./GridSpanDialog"));

// Grid spacing is in document pixels, just like rulers and guides.
const GRID_STEP = 24;

const overlayCSS = `
@media (pointer:fine) and (not (forced-colors:active)) and (not (prefers-contrast:more)) { html { scrollbar-color:#687789 #edf1f5; } }
[data-studiora] { cursor: pointer; }
[data-canvas-writing], [data-canvas-writing] *,
:is(h1, h2, h3, h4, h5, h6, p)[data-studiora-selected], [data-studiora-selected] :is([data-studiora-text], [data-studiora-list-copy], [data-studiora-label-copy]),
[data-studiora-selected][data-studiora-text] { cursor: text; }
[data-canvas-writing] { outline: 2px solid #3858e9 !important; outline-offset: 2px; }
[data-studiora]:hover, [data-studiora-host-hovered] { outline: 1px dashed #3858e9; outline-offset: 1px; }
[data-studiora-selected] { outline: 2px solid #3858e9 !important; outline-offset: 2px; }
[data-move-target="inside"] { outline: 3px solid #3858e9 !important; outline-offset: -2px; }
[data-move-target="before"] { box-shadow: 0 -3px 0 #3858e9 !important; }
[data-move-target="after"] { box-shadow: 0 3px 0 #3858e9 !important; }
[data-move-axis="inline"][data-move-target="before"], [data-move-axis="inline-reverse"][data-move-target="after"] {
  box-shadow: -3px 0 0 #3858e9 !important;
}
[data-move-axis="inline"][data-move-target="after"], [data-move-axis="inline-reverse"][data-move-target="before"] {
  box-shadow: 3px 0 0 #3858e9 !important;
}
[data-studiora-word] { text-decoration: underline dotted 2px #7c6bd6 !important; text-underline-offset: .22em !important; }
[data-studiora-word="check"] { text-decoration-style: wavy !important; text-decoration-thickness: 1px !important; }
img[data-studiora-word], figure[data-studiora-word], [data-studiora-word]:has(> img) { text-decoration: none !important; box-shadow: inset 0 0 0 2px #7c6bd6 !important; }
[data-studiora-issue] { outline: 2px solid #dc2626 !important; outline-offset: 2px; }
`;

// Only empty insertion targets use these fallbacks. Declare this layer
// before compiled styles so author dimensions win even on an empty target.
const editorDefaultsCSS = `
@layer studiora-editor-defaults {
  [data-studiora] { --studiora-editor-empty-min-block: 34px; }
  p[data-studiora]:empty { min-block-size: 1lh; }
  :where(.group, .column)[data-studiora]:not(:has(> :not(.studiora-background-video, .studiora-background-media, .studiora-background-button))) {
    min-block-size: var(--studiora-editor-empty-min-block);
    min-inline-size: min(100%, 28px);
    outline: 1px dashed rgb(95 112 139 / 52%); outline-offset: -1px;
  }
  .columns[data-studiora]:not(:has(> .column > :not(.studiora-background-video))) {
    min-inline-size: min(100%, 9rem);
  }
}
`;

// WebKit neither plays a video in this frame, which runs no scripts, nor hides
// its own player bar there, so the picture behind the video stands in for it.
const stillVideoCSS = ".studiora-background-video { display: none !important; }";

export function Canvas(props: {
  projectID: string;
  previewOnly?: boolean;
  previewLabel?: string;
  onPreviewReady?: () => void;
  design: Doc;
  pageId: string;
  view: PostView;
  // The language to show the page in, when it holds several; "" is its own.
  language?: string;
  selected: string;
  issuePaths: string[];
  // width is the device width the page is laid out at; when the stage is
  // narrower Fit scales the page down, so desktop styles (1024px and
  // up) show as they will on a desktop.
  width: number;
  zoom?: number | null;
  onScale?: (scale: number) => void;
  placeGuide?: MutableRefObject<((axis: keyof Guides) => void) | undefined>;
  onSelect: (path: string) => void;
  onCommitText?: (path: string, field: string, value: Words) => void;
  onListLevel?: (path: string, direction: ListLevelDirection) => string | undefined;
  onOpenWriting?: (path: string) => void;
  onSave?: () => void;
  textCommand?: CanvasTextCommand;
  finishWriting?: MutableRefObject<(() => boolean) | undefined>;
  onMeasure?: (element: RenderedElement | null) => void;
  onAddAt?: (path: string, insertAt?: GapInsertion) => void;
  onAddChild?: (doc: Doc, path: string) => void;
  onAddColumn?: (path: string, side: ColumnSide) => void;
  onAddRow?: (path: string, side: RowSide) => void;
  onResizeColumns?: (plan: PairPlan, width: number) => void;
  onBoxResizeStart?: (device: PreviewDevice) => void;
  onBoxResizePreview?: (path: string, patch?: Record<string, string>) => void;
  onBoxResize?: (doc: Doc) => void;
  applyGridSpan?: (doc: Doc, path: string) => void;
  latestDesign?: () => Doc | null;
  contextCommands?: Command[];
  onDeleteAt?: (path: string) => void;
  onMoveAt?: (path: string, displayed?: Doc) => void;
  // The place in the bottom bar for the selected element's actions.
  actionSlot?: HTMLElement | null;
  dragMove?: DragMove;
  onKeyDown?: (event: KeyboardEvent) => void;
  // Rulers along the top and left, in the page's own pixels; guides are
  // lines at page positions (x from the left, y from the top of the page),
  // added by clicking a ruler, moved by dragging, removed by double-click.
  rulers?: boolean;
  showGuides?: boolean;
  showGrid?: boolean;
  layoutGuideMargins?: LayoutGuideMargins;
  gridGapAxis?: GridGapAxis;
  guides?: Guides;
  onGuides?: (g: Guides) => void;
  // rtl shows the page right to left (atlas Preview RTL) without changing
  // the design: the canvas page's own direction comes back when it is off.
  rtl?: boolean;
}) {
  const { text } = useText();
  const frame = useRef<HTMLIFrameElement>(null);
  const inputPlane = useRef<HTMLDivElement>(null);
  const endedWriting = useRef(false);
  const hostHover = useRef<Element>();
  const touch = useRef<{ id: number; startY: number; lastY: number; moved: boolean }>();
  const nativeWebKit = needsHostCanvasInput(navigator.userAgent);
  const hostInput = !props.previewOnly && nativeWebKit;

  const endpoint = `/preview/${encodeURIComponent(props.projectID)}/.studiora-canvas.html`;
  const onSelect = useRef(props.onSelect);
  onSelect.current = props.onSelect;
  const current = useRef(props);
  current.current = props;
  const [document, setDocument] = useState<Document | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState<"too-large" | "unavailable" | null>(null);
  const [retry, setRetry] = useState(0);
  const [context, setContext] = useState<CanvasContext | null>(null);
  const [gridSpan, setGridSpan] = useState<GridSpanRequest>();
  useEffect(() => { setGridSpan(undefined); }, [props.pageId, props.view]);
  const [scrollY, setScrollY] = useState(0);
  const [pageHeight, setPageHeight] = useState(0);
  const worker = useRef<Work<CanvasDraft>>();
  const originalDirection = useRef("");
  const appliedView = useRef<CanvasDraft>();
  const requestSectionGap = useRef<(() => void) | undefined>();
  const requestChildActions = useRef<(() => void) | undefined>();
  const requestColumnEdges = useRef<(() => void) | undefined>();
  const requestPairHandles = useRef<(() => void) | undefined>();
  const continueListWriting = useRef("");
  const writing = useCanvasWriting((path, field, value) => current.current.onCommitText?.(path, field, value));
  const writingDock = useRef<HTMLDivElement>(null);
  const writingRef = useRef(writing);
  writingRef.current = writing;
  const startWriting = (path: string, at?: { x: number; y: number }, hit?: Element | null) => {
    const live = current.current;
    const shown = appliedView.current;
    if (live.previewOnly || !live.onCommitText || !shown || shown.pageId !== live.pageId || shown.view !== live.view || shown.language !== live.language) return;
    const host = document?.querySelector<HTMLElement>(`[data-studiora="${CSS.escape(path)}"]`);
    // A tab's name is drawn in the row of tabs, apart from what it shows.
    const label = document?.querySelector(`[data-studiora-tab][data-studiora="${CSS.escape(path)}"]`);
    const found = host && copyElement(host, hit) || label && copyElement(label, hit);
    const copy = found && readCopy(live.design, live.pageId, path, found.field, live.language);
    const rendered = found && readCopy(shown.design, shown.pageId, path, found.field, shown.language);
    if (!found || !copy || copy.text !== rendered?.text || copy.rich !== rendered.rich) return;
    setContext(null);
    writingRef.current.begin({ ...found, path, copy, label: text("writing.text"), at, quiet: hostInput });
  };
  const startRef = useRef(startWriting);
  startRef.current = startWriting;
  useLayoutEffect(() => {
    const command = props.textCommand;
    if (!command || !document) return;
    command.current = path => startRef.current(path);
    return () => { command.current = undefined; };
  }, [props.textCommand, document]);

  useLayoutEffect(() => {
    const finish = props.finishWriting;
    if (!finish) return;
    finish.current = () => writingRef.current.finish();
    return () => { finish.current = undefined; };
  }, [props.finishWriting]);
  useLayoutEffect(() => {
    const active = writingRef.current.session.current;
    if (active && active.path !== props.selected) writingRef.current.finish(false);
  }, [props.selected, props.pageId, props.view, props.language]);
  const displayedDesign = () => {
    const shown = appliedView.current, wanted = current.current;
    return shown?.design === wanted.design && shown.pageId === wanted.pageId && shown.view === wanted.view && shown.language === wanted.language ? shown.design : undefined;
  };
  const moveAt = (path: string) => {
    const design = displayedDesign();
    current.current.onMoveAt?.(design ? path : "", design);
  };
  const revealNext = useRef(false);
  const selectWithoutReveal = useRef(false);
  const requestMeasure = useRef<() => void>();
  // The first click selects. Another click on the same element writes in the
  // text under the pointer, and so does a click straight from another text.
  const clicked = (path: string, at: { x: number; y: number }, hit: Element | null, writing = false) => {
    const again = !!path && path === current.current.selected;
    setContext(null);
    onSelect.current(path);
    if (again) startRef.current(path, at, hit);
    else if (writing && path) requestAnimationFrame(() => {
      if (current.current.selected === path) startRef.current(path, at, hit);
    });
  };
  const applyDirection = (doc: Document) => {
    const direction = current.current.rtl ? "rtl" : originalDirection.current;
    if (direction) doc.documentElement.dir = direction;
    else doc.documentElement.removeAttribute("dir");
  };

  const mark = (doc: Document, reveal: boolean) => {
    doc.querySelectorAll<HTMLElement>("[data-studiora-placeholder]").forEach((el) => {
      const key = unfinishedMediaMessage[el.dataset.studioraPlaceholder ?? ""];
      const label = el.querySelector("span");
      if (key && label && label.textContent !== text(key)) label.textContent = text(key);
    });
    const { issuePaths, selected, design, pageId, language } = current.current;
    const page = language && !current.current.previewOnly ? design.pages?.find((item) => item.id === pageId) : undefined;
    doc.querySelectorAll("[data-studiora-word]").forEach((el) => el.removeAttribute("data-studiora-word"));
    for (const word of page ? pageWords(design, page, language!) : []) {
      if (word.state === "ready") continue;
      const menu = word.field.startsWith("menu:"), host = word.path && !menu && doc.querySelector(`[data-studiora="${CSS.escape(word.path)}"]`);
      const texts = menu || !word.path ? doc.querySelectorAll(`[data-studiora-text="${CSS.escape(word.field)}"]`)
        : host ? [[...host.querySelectorAll("[data-studiora-text], [data-studiora-list-copy], [data-studiora-label-copy]")]
          .find((el) => el.closest("[data-studiora]") === host && (el.getAttribute("data-studiora-text") ?? "text") === word.field) ?? host] : [];
      texts.forEach((el) => el.setAttribute("data-studiora-word", word.state));
    }
    settleDisclosures(doc, selected);
    settleTabs(doc, selected);
    doc.querySelectorAll("[data-studiora-selected],[data-studiora-issue]").forEach((el) => {
      el.removeAttribute("data-studiora-selected");
      el.removeAttribute("data-studiora-issue");
    });
    for (const p of issuePaths)
      doc.querySelector(`[data-studiora="${CSS.escape(p)}"]`)?.setAttribute("data-studiora-issue", "");
    if (selected) {
      const el = doc.querySelector(`[data-studiora="${CSS.escape(selected)}"]`);
      el?.setAttribute("data-studiora-selected", "");
      if (reveal) el?.scrollIntoView({ block: "nearest" });
    }
  };
  useEffect(() => {
    if (!document) return;
    revealNext.current = !!props.selected && appliedView.current?.design !== current.current.design;
    if (!revealNext.current) mark(document, !selectWithoutReveal.current);
    selectWithoutReveal.current = false;
  }, [document, props.selected]);
  useEffect(() => { if (document) mark(document, false); }, [document, props.issuePaths, text]);
  useEffect(() => { if (document) applyDirection(document); }, [document, props.rtl]);
  useEffect(() => {
    if (document && props.selected && props.gridGapAxis && !props.previewOnly) {
      return watchGridGapGuides(document, props.selected, props.gridGapAxis);
    }
  }, [document, props.selected, props.gridGapAxis, props.previewOnly]);

  useEffect(() => {
    const doc = document;
    const win = doc?.defaultView;
    if (!doc || !win) return;
    let target: Element | null = null;
    let tick = 0;
    const observer = new ResizeObserver(queue);
    function queue() {
      if (tick) return;
      tick = requestAnimationFrame(() => {
        tick = 0;
        const { selected, onMeasure } = current.current;
        const node = selected ? doc!.querySelector(`[data-studiora="${CSS.escape(selected)}"]`) : null;
        if (node !== target) {
          if (target) observer.unobserve(target);
          if (node) observer.observe(node);
          target = node;
        }
        const authored = appliedView.current && getNode(appliedView.current.design, selected);
        const itemMargin = authored?.type === "button" && usesItemMargin(authored.props);
        onMeasure?.(node ? measureElement(node, selected, itemMargin) : null);
      });
    }
    requestMeasure.current = queue;
    win.addEventListener("resize", queue);
    doc.fonts?.addEventListener("loadingdone", queue);
    queue();
    return () => {
      requestMeasure.current = undefined;
      if (tick) cancelAnimationFrame(tick);
      observer.disconnect();
      win.removeEventListener("resize", queue);
      doc.fonts?.removeEventListener("loadingdone", queue);
    };
  }, [document]);

  useEffect(() => { requestMeasure.current?.(); }, [props.selected, props.width, props.rtl]);

  // Only the canvas belongs in the frame. If something else ever loads there,
  // keep the words being written and bring the canvas back.
  const showFrame = () => {
    const view = frame.current, doc = view?.contentDocument ?? null;
    if (!view || doc?.URL.split("#")[0] === new URL(endpoint, window.location.href).href) { setDocument(doc); return; }
    if (!writingRef.current.finish()) writingRef.current.finish(false);
    setDocument(null);
    setReady(false);
    appliedView.current = undefined;
    view.src = endpoint;
  };


  useEffect(() => {
    const doc = document, win = doc?.defaultView;
    if (!doc || !win) return;
    const overlay = doc.createElement("style");
    overlay.setAttribute("data-canvas-overlay", "");
    overlay.textContent = overlayCSS;
    const defaults = doc.createElement("style");
    defaults.textContent = editorDefaultsCSS;
    const still = doc.createElement("style");
    still.textContent = stillVideoCSS;
    if (nativeWebKit) doc.head.appendChild(still);
    if (!props.previewOnly) {
      doc.head.prepend(defaults);
      doc.head.appendChild(overlay);
    }
    const track = () => {
      setScrollY(win.scrollY);
      setPageHeight(doc.documentElement.scrollHeight);
    };
    // Keys and assistive tools click without a place; then the target counts.
    const pointed = (event: MouseEvent) => event.clientX || event.clientY ? canvasHit(doc, event.clientX, event.clientY) : event.target as Element | null;
    const select = (event: MouseEvent) => {
      if (event.button !== 0) return;
      if (current.current.previewOnly && (event.target as Element | null)?.closest?.(
        'details > summary, .studiora-pricing > .pricing-billing > label',
      )) return; // Native disclosure and billing previews never submit or navigate.
      const active = writingRef.current.session.current;
      if (active?.element.contains(event.target as Node)) {
        if ((event.target as Element | null)?.closest?.("a")) event.preventDefault();
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      const wasWriting = !!active;
      if (!writingRef.current.finish()) return;
      if (current.current.previewOnly) {
        const tab = (event.target as Element | null)?.closest?.("[data-studiora-tab]");
        if (tab) settleTabs(doc, tab.getAttribute("data-studiora") ?? "");
        return;
      }
      const hit = pointed(event);
      clicked(hit?.closest?.("[data-studiora]")?.getAttribute("data-studiora") ?? "", { x: event.clientX, y: event.clientY }, hit, wasWriting);
    };
    const doubleClick = (event: MouseEvent) => {
      if (event.button !== 0 || current.current.previewOnly) return;
      const hit = pointed(event), path = hit?.closest?.("[data-studiora]")?.getAttribute("data-studiora");
      if (path) startRef.current(path, { x: event.clientX, y: event.clientY }, hit);
    };
    const blockSubmit = (event: SubmitEvent) => event.preventDefault();
    const openContext = (path: string, x: number, y: number) => {
      if (!current.current.onAddAt && !current.current.onDeleteAt && !current.current.onMoveAt) return;
      if (path !== current.current.selected) {
        selectWithoutReveal.current = true;
        onSelect.current(path);
      }
      setContext({ path, x, y });
    };
    const rightClick = (event: MouseEvent) => {
      if (writingRef.current.session.current?.element.contains(event.target as Node)) return;
      if (!writingRef.current.finish()) { event.preventDefault(); return; }
      const path = pointed(event)?.closest?.("[data-studiora]")?.getAttribute("data-studiora");
      if (!path) { setContext(null); return; }
      event.preventDefault();
      openContext(path, event.clientX, event.clientY);
    };
    const shortcut = (event: KeyboardEvent) => {
      const session = writingRef.current.session.current;
      if (session) {
        if (event.key === "Tab" && !event.altKey && !event.ctrlKey && !event.metaKey && !event.isComposing && !session.composing) {
          const live = current.current;
          const direction = event.shiftKey ? "outdent" : "indent";
          if (live.onListLevel && canChangeListLevel(live.design, session.path, direction)) {
            event.preventDefault();
            event.stopPropagation();
            if (writingRef.current.finish()) continueListWriting.current = live.onListLevel(session.path, direction) ?? "";
            return;
          }
        }
        if ((event.key === "Escape" || (event.key === "Enter" && !session.formatted)) && !event.isComposing && !session.composing) {
          event.preventDefault();
          event.stopPropagation();
          writingRef.current.finish(true, true);
        }
        return; // composition and local typing undo stay in the editor
      }
      if ((event.key === "F2" || event.key === "Enter") && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey &&
          current.current.selected && !current.current.previewOnly) {
        startRef.current(current.current.selected);
        if (writingRef.current.session.current) { event.preventDefault(); return; }
      }
      if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
        const path = current.current.selected;
        const el = path && doc.querySelector(`[data-studiora="${CSS.escape(path)}"]`);
        const bounds = el && el.getBoundingClientRect();
        if (bounds) {
          event.preventDefault();
          openContext(path, bounds.left + Math.min(12, bounds.width), bounds.top + Math.min(12, bounds.height));
          return;
        }
      }
      current.current.onKeyDown?.(event);
    };
    const blockNativeDrag = (event: DragEvent) => event.preventDefault();
    const targetAt = (event: DragEvent) => displayedDesign()
      ? (event.target as Element | null)?.closest?.("[data-studiora]") : null;
    const dragOver = (event: DragEvent) => {
      // Do not let dropped links, files or text navigate the iframe.
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "none";
      const target = targetAt(event);
      if (target) current.current.dragMove?.hover(event, target.getAttribute("data-studiora")!, target);
      else current.current.dragMove?.clearTarget();
    };
    const drop = (event: DragEvent) => {
      event.preventDefault();
      const target = targetAt(event);
      if (current.current.dragMove) current.current.dragMove.drop(event, target?.getAttribute("data-studiora") ?? "", target ?? doc.documentElement);
    };
    const dragLeave = (event: DragEvent) => {
      if (!event.relatedTarget) current.current.dragMove?.clearTarget();
    };
    doc.addEventListener("dragstart", blockNativeDrag, true);
    doc.addEventListener("dragover", dragOver, true);
    doc.addEventListener("dragleave", dragLeave, true);
    doc.addEventListener("drop", drop, true);
    doc.addEventListener("click", select, true);
    doc.addEventListener("dblclick", doubleClick, true);
    doc.addEventListener("contextmenu", rightClick, true);
    doc.addEventListener("submit", blockSubmit, true);
    doc.addEventListener("keydown", shortcut, true);
    win.addEventListener("scroll", track, { passive: true });
    const observer = new ResizeObserver(track);
    observer.observe(doc.body);
    worker.current = latestWork(
      async (draft, signal) => {
        const res = await fetch(endpoint, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(canvasPayload(draft)), signal,
        });
        if (!res.ok) throw new Error(String(res.status));
        return (await res.json()) as CanvasMarkup;
      },
      (result, draft) => {
        // The React state can change between dispatch and the next animation
        // frame. Do not show an older snapshot even in that small interval.
        const next = current.current;
        if (draft.design !== next.design || draft.pageId !== next.pageId || draft.view !== next.view || draft.language !== next.language) return;
        const previous = appliedView.current;
        if (writingRef.current.session.current && (previous?.pageId !== draft.pageId || previous?.view !== draft.view || previous?.language !== draft.language))
          writingRef.current.finish(false);
        updateCanvas(doc, result, !next.previewOnly);
        originalDirection.current = result.direction;
        applyDirection(doc);
        if (previous && (previous.pageId !== draft.pageId || previous.view !== draft.view)) win.scrollTo(0, 0);
        appliedView.current = draft;
        if (continueListWriting.current) {
          const path = continueListWriting.current;
          continueListWriting.current = "";
          if (path === next.selected) startRef.current(path);
        }
        mark(doc, revealNext.current);
        revealNext.current = false;
        requestMeasure.current?.();
        requestColumnEdges.current?.();
        requestChildActions.current?.();
        requestSectionGap.current?.();
        requestPairHandles.current?.();
        track();
        setFailed(null);
        setReady(true);
        if (next.previewOnly) next.onPreviewReady?.();
      },
      (error) => {
        // Invalid intermediate drafts are reported by autosave. The last
        // valid canvas can stay visible; unavailable transport needs feedback.
        const status = error instanceof Error ? error.message : "";
        setFailed(status === "413" ? "too-large" : status === "422" && appliedView.current ? null : "unavailable");
      },
    );
    return () => {
      worker.current?.close();
      worker.current = undefined;
      observer.disconnect();
      defaults.remove();
      still.remove();
      overlay.remove();
      doc.removeEventListener("dragstart", blockNativeDrag, true);
      doc.removeEventListener("dragover", dragOver, true);
      doc.removeEventListener("dragleave", dragLeave, true);
      doc.removeEventListener("drop", drop, true);
      doc.removeEventListener("click", select, true);
      doc.removeEventListener("dblclick", doubleClick, true);
      doc.removeEventListener("contextmenu", rightClick, true);
      doc.removeEventListener("submit", blockSubmit, true);
      doc.removeEventListener("keydown", shortcut, true);
      win.removeEventListener("scroll", track);
    };
  }, [document, endpoint, props.previewOnly]);

  // While a text is open its tools stay beside it. WebKit's input plane gets an
  // opening there, so the browser itself places the caret and selects words.
  useLayoutEffect(() => {
    const win = document?.defaultView;
    if (!writing.active || !win) return;
    const plane = inputPlane.current;
    let tick = 0;
    const place = () => {
      tick = requestAnimationFrame(place);
      const element = writingRef.current.session.current?.element;
      const bounds = frame.current?.getBoundingClientRect(), dock = writingDock.current;
      const stage = dock?.offsetParent?.getBoundingClientRect();
      if (!element || !bounds || !dock || !stage) return;
      const ratio = bounds.width / win.innerWidth || 1, text = element.getBoundingClientRect();
      const box = { left: text.left * ratio, top: text.top * ratio, right: text.right * ratio, bottom: text.bottom * ratio };
      const position = toolPlace(box, { width: dock.offsetWidth, height: dock.offsetHeight }, bounds, stage);
      dock.style.left = `${position.left}px`;
      dock.style.top = `${position.top}px`;
      if (!plane) return;
      setScrollY(win.scrollY); // scrolling over the opening is not reported either
      const hole = [box.left - 3, box.top - 3, box.right + 3, box.bottom + 3].map(Math.round);
      const [l, t, r, b] = hole;
      const clip = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${l}px ${t}px, ${l}px ${b}px, ${r}px ${b}px, ${r}px ${t}px, ${l}px ${t}px)`;
      if (plane.style.clipPath !== clip) plane.style.clipPath = clip;
    };
    place();
    return () => { cancelAnimationFrame(tick); if (plane) plane.style.clipPath = ""; };
  }, [document, writing.active]);
  useEffect(() => hostInput ? onWritingKey((key) => {
    const session = writingRef.current.session.current;
    if (!session || window.document.activeElement !== frame.current) return;
    const live = current.current, direction = key === "Shift+Tab" ? "outdent" : "indent";
    if (key.endsWith("Tab")) {
      if (!live.onListLevel || !canChangeListLevel(live.design, session.path, direction)) return;
      if (writingRef.current.finish()) continueListWriting.current = live.onListLevel(session.path, direction) ?? "";
    } else if (writingRef.current.finish(true, key === "Escape")) {
      if (key === "Escape") inputPlane.current?.focus({ preventScroll: true });
      else live.onSave?.();
    }
  }) : undefined, [hostInput]);

  const { design, pageId, view, language } = props;
  useEffect(() => { setContext(null); }, [pageId, view]);
  const lastEdit = useRef({ design, pageId, view, language, selected: props.selected });
  useLayoutEffect(() => {
    const previous = lastEdit.current;
    const path = props.selected;
    lastEdit.current = { design, pageId, view, language, selected: path };
    if (writingRef.current.session.current?.path === path || !document || !path || path !== previous.selected || previous.design === design ||
      previous.pageId !== pageId || previous.view !== view ||
      language || previous.language !== language || appliedView.current?.language !== language ||
      appliedView.current?.pageId !== pageId || appliedView.current.view !== view) return;
    const before = getNode(previous.design, path), after = getNode(design, path);
    if (!after || before?.type !== after.type || !["heading", "paragraph", "list-item"].includes(after.type) ||
      before.props?.rich || after.props?.rich || before.props?.text === after.props?.text) return;
    const original = document.querySelector(`[data-studiora="${CSS.escape(path)}"]`);
    const el = after.type === "list-item" ? original?.querySelector(":scope > [data-studiora-list-copy]") :
      original?.querySelector(":scope > [data-studiora-label-copy]") ?? original;
    if (el && !el.children.length) {
      el.textContent = after.props?.text ?? "";
      requestMeasure.current?.();
    }
  }, [document, design, pageId, view, language, props.selected]);

  useEffect(() => {
    if (!document) return;
    const id = requestAnimationFrame(() => worker.current?.submit({ design, pageId, view, language }));
    return () => cancelAnimationFrame(id);
  }, [document, design, pageId, view, language, retry]);

  const pan = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = pan.current;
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
  }, [props.rulers]);
  const scale = props.zoom != null ? props.zoom / 100 : room.w > 0 ? Math.min(1, room.w / props.width) : 1;
  useEffect(() => { props.onScale?.(scale); }, [props.onScale, scale]);
  useLayoutEffect(() => {
    if (!props.placeGuide) return;
    const target = props.placeGuide;
    target.current = (axis) => {
      const view = pan.current;
      if (!view || room.w <= 0 || room.h <= 0) return;
      const position = axis === "x"
        ? Math.min(props.width, (view.scrollLeft + Math.min(room.w, props.width * scale) / 2) / scale)
        : scrollY + room.h / scale / 2;
      const values = guides[axis];
      const point = Math.round(position);
      if (values.includes(point)) {
        props.onGuides?.(guides);
        return;
      }
      props.onGuides?.({ ...guides, [axis]: [...values, point] });
    };
    return () => { target.current = undefined; };
  });
  const viewH = room.h > 0 ? room.h / scale : 0;
  const gridStep = GRID_STEP * scale;
  const layout = layoutGuidePreset(props.width);
  const layoutLines = props.layoutGuideMargins && guidePositions(props.width, layout.columns, props.layoutGuideMargins[layout.device]);
  const guides = props.guides ?? { x: [], y: [] };
  const setGuides = (g: Guides) => props.onGuides?.(g);
  const pointerTarget = (event: Pick<MouseEvent, "clientX" | "clientY">) => {
    const view = document?.defaultView, bounds = frame.current?.getBoundingClientRect();
    const point = view && bounds && frameViewportPoint(bounds, { width: view.innerWidth, height: view.innerHeight }, event);
    const target = point && document && canvasHit(document, point.clientX, point.clientY);
    const element = target?.closest("[data-studiora]");
    return point && target && element ? { point, target, element, path: element.getAttribute("data-studiora") ?? "" } : null;
  };
  const hover = (element?: Element) => {
    if (hostHover.current === element) return;
    hostHover.current?.removeAttribute("data-studiora-host-hovered");
    element?.setAttribute("data-studiora-host-hovered", "");
    hostHover.current = element;
  };
  const scrollCanvas = (y: number) => {
    const view = document?.defaultView;
    if (!view) return;
    view.scrollBy(0, y);
    setScrollY(view.scrollY);
  };
  useEffect(() => {
    const plane = inputPlane.current;
    if (!plane || !hostInput) return;
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey) return; // keep browser zoom available
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? room.h : 1;
      if ((event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) && pan.current) {
        pan.current.scrollLeft += (event.deltaX || event.deltaY) * unit;
      } else {
        scrollCanvas(event.deltaY * unit / scale);
      }
      event.preventDefault();
    };
    plane.addEventListener("wheel", wheel, { passive: false });
    return () => {
      plane.removeEventListener("wheel", wheel);
      hover();
    };
  }, [document, hostInput, ready, room.h, scale]);

  const contentTarget = props.onAddChild && canvasContentTarget(design, props.selected);
  const selectedKind = props.selected ? getNode(design, props.selected)?.type : undefined;
  // Table structure still uses its table ribbon, Outline and context menu.
  const hasQuickActions = selectedKind && selectedKind !== "table-row" && selectedKind !== "table-cell";
  const columnMode = props.onAddColumn ? columnInsertionAvailability(design, props.selected) : "unavailable";
  const selectedColumn = columnMode === "available"
    ? columnSelectionAt(design, props.selected) : "";
  const addColumn = (path: string, side: ColumnSide) => {
    if (!displayedDesign() || !writingRef.current.finish()) return;
    props.onAddColumn?.(path, side);
  };
  const resizeRow = props.onResizeColumns && rowOf(design, props.selected);
  const resizeNode = props.onBoxResize && getNode(design, props.selected);
  const boxScope = previewStyleDevice(props.width);
  const boxValues = (patch: BoxResize) => Object.entries(patch).map(([key, value]) => [styleKey(key, boxScope), value] as const);
  return (
    <div className={`canvas-stage${props.rulers ? " with-rulers" : ""}`}>
      {props.rulers && (
        <>
          <Ruler
            axis="y"
            length={room.h}
            scale={scale}
            start={scrollY}
            onPick={(y) => setGuides({ ...guides, y: [...guides.y, y] })}
          />
          <span className="ruler-corner" title={text("canvas.pixels")}>px</span>
        </>
      )}
      <div className="canvas-pan" ref={pan} dir="ltr"
        role="region" aria-label={text("canvas.pan")} tabIndex={room.w > 0 && props.width * scale > room.w + 1 ? 0 : undefined}>
        <div className="canvas-fit" style={{ width: props.width * scale }}>
          {props.rulers && (
            <Ruler
              axis="x"
              length={props.width * scale}
              scale={scale}
              start={0}
              onPick={(x) => setGuides({ ...guides, x: [...guides.x, x] })}
            />
          )}
          <div className="canvas-surface">
            {ready && props.showGrid && (
              <div
                className="canvas-grid"
                aria-hidden="true"
                style={{
                  backgroundSize: `${gridStep}px ${gridStep}px`,
                  backgroundPosition: `0 ${-(scrollY % GRID_STEP) * scale}px`,
                }}
              />
            )}
            {ready && !props.previewOnly && layoutLines?.length ? (
              <div className="canvas-layout-guide" aria-hidden="true">
                {layoutLines.map(position =>
                  <span key={position} data-layout-guide-line={position} style={{ left: position * scale }} />)}
              </div>
            ) : null}
            {props.showGuides && (
              <div className="guides" data-page-height={pageHeight}>
                {guides.x.map((x, i) => (
                  <Guide
                    key={`x${i}`}
                    axis="x"
                    at={x}
                    pos={x * scale}
                    scale={scale}
                    limit={Math.max(x, props.width)}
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
                      limit={Math.max(y, pageHeight)}
                      onMove={(v) => setGuides({ ...guides, y: guides.y.map((g, j) => (j === i ? v : g)) })}
                      onRemove={() => setGuides({ ...guides, y: guides.y.filter((_, j) => j !== i) })}
                    />
                  ),
                )}
              </div>
            )}
            <iframe
              ref={frame}
              className={props.previewOnly ? "canvas template-preview-frame" : "canvas"}
              title={props.previewOnly ? props.previewLabel || text("templateGallery.actualCanvas") : text("canvas.label")}
              src={endpoint}
              sandbox="allow-same-origin"
              tabIndex={hostInput ? -1 : undefined}
              onLoad={showFrame}
              data-scale={scale.toFixed(3)}
              style={{
                width: props.width,
                height: room.h > 0 ? room.h / scale : "100%",
                transform: scale !== 1 ? `scale(${scale})` : undefined,
              }}
            />
            {hostInput && ready && document && (
              <div ref={inputPlane} className="canvas-input-plane" role="region" aria-label={text("canvas.label")} tabIndex={0}
                style={{ right: Math.max(0, ((document.defaultView?.innerWidth ?? 0) - document.documentElement.clientWidth) * scale) }}
                onClick={(event) => {
                  if (event.button !== 0 || touch.current?.moved) { touch.current = undefined; return; }
                  const hit = pointerTarget(event);
                  selectWithoutReveal.current = true;
                  clicked(hit?.path ?? "", { x: hit?.point.clientX ?? 0, y: hit?.point.clientY ?? 0 }, hit?.target ?? null, endedWriting.current);
                  endedWriting.current = false;
                }}
                onDoubleClick={(event) => {
                  const hit = pointerTarget(event);
                  if (event.button === 0 && hit?.path) startRef.current(hit.path, { x: hit.point.clientX, y: hit.point.clientY }, hit.target);
                }}
                onContextMenu={(event) => {
                  event.preventDefault();
                  const hit = pointerTarget(event);
                  if (!hit?.path || (!props.onAddAt && !props.onDeleteAt && !props.onMoveAt)) {
                    setContext(null);
                    return;
                  }
                  selectWithoutReveal.current = true;
                  onSelect.current(hit.path);
                  setContext({ path: hit.path, x: hit.point.clientX, y: hit.point.clientY });
                }}
                onPointerDownCapture={() => { endedWriting.current = writing.active; }}
                onPointerDown={(event) => {
                  touch.current = undefined;
                  if (event.pointerType !== "touch") return;
                  touch.current = { id: event.pointerId, startY: event.clientY, lastY: event.clientY, moved: false };
                  event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerMove={(event) => {
                  if (event.pointerType !== "touch") { hover(pointerTarget(event)?.element); return; }
                  const active = touch.current;
                  if (active?.id !== event.pointerId) return;
                  if (!active.moved && Math.abs(event.clientY - active.startY) < 6) return;
                  active.moved = true;
                  scrollCanvas((active.lastY - event.clientY) / scale);
                  active.lastY = event.clientY;
                }}
                onPointerLeave={() => hover()}
                onPointerCancel={() => { touch.current = undefined; }}
                onKeyDown={(event) => {
                  if ((event.key === "F2" || event.key === "Enter") && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey && props.selected) {
                    startRef.current(props.selected);
                    if (writingRef.current.session.current) { event.preventDefault(); return; }
                  }
                  if ((event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) && props.selected &&
                    (props.onAddAt || props.onDeleteAt || props.onMoveAt)) {
                    const bounds = document.querySelector(`[data-studiora="${CSS.escape(props.selected)}"]`)?.getBoundingClientRect();
                    if (bounds) {
                      event.preventDefault();
                      setContext({ path: props.selected, x: bounds.left + Math.min(12, bounds.width), y: bounds.top + Math.min(12, bounds.height) });
                    }
                    return;
                  }
                  if (!event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) {
                    const steps: Record<string, number> = { ArrowUp: -40, ArrowDown: 40, PageUp: -viewH, PageDown: viewH, Home: -pageHeight, End: pageHeight };
                    if (Object.prototype.hasOwnProperty.call(steps, event.key)) {
                      event.preventDefault();
                      scrollCanvas(steps[event.key]);
                    }
                  }
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "none";
                  const hit = displayedDesign() && pointerTarget(event);
                  if (hit?.path) props.dragMove?.hover(event.nativeEvent, hit.path, hit.element, hit.point);
                  else props.dragMove?.clearTarget();
                }}
                onDragLeave={() => props.dragMove?.clearTarget()}
                onDrop={(event) => {
                  event.preventDefault();
                  const hit = displayedDesign() && pointerTarget(event);
                  if (hit?.path) props.dragMove?.drop(event.nativeEvent, hit.path, hit.element, hit.point);
                  else props.dragMove?.end();
                }}
              />
            )}
            {!props.previewOnly && ready && document && props.onAddAt && !props.view && !context && !writing.active &&
              <Suspense fallback={null}>
                <SectionGapAction frameDoc={document} design={design} pageId={props.pageId} selected={props.selected}
                  scale={scale} fresh={() => displayedDesign() === design} queueMeasure={requestSectionGap}
                  onOpen={(path, insertAt) => {
                    if (writingRef.current.finish()) current.current.onAddAt?.(path, insertAt);
                  }} />
              </Suspense>}
            {!props.previewOnly && ready && document && contentTarget && !context && !writing.active &&
              <CanvasContentActions key={props.selected} frameDoc={document} design={design} path={props.selected}
                target={contentTarget} scale={scale} queueMeasure={requestChildActions}
                fresh={() => displayedDesign() === design}
                onChoose={(choice) => {
                  const latest = current.current.latestDesign?.();
                  // A save can advance the revision without changing the displayed node.
                  // The insertion planner still requires that exact node in the latest design.
                  if (!latest || displayedDesign() !== design || current.current.selected !== props.selected ||
                      !writingRef.current.finish()) return false;
                  const next = addCanvasContent(latest, props.selected, contentTarget, choice);
                  if (!next) return false;
                  current.current.onAddChild?.(next.doc, next.path);
                  frame.current?.focus();
                  return true;
                }} />}
            {!props.previewOnly && ready && document && selectedColumn && !writing.active && (
              <ColumnEdgeActions doc={document} path={selectedColumn} scale={scale} fresh={() => !!displayedDesign()}
                queueMeasure={requestColumnEdges} onAdd={addColumn} />
            )}
            {!props.previewOnly && ready && document && !context && !writing.active && !props.view && resizeNode &&
              resizeNode.type === "group" && !resizeNode.props?.gridCell && !resizeNode.props?.imageTextLayout &&
              !resizeNode.props?.galleryLayout && !resizeNode.props?.pricingData && <Suspense fallback={null}>
                <BoxResizeHandles key={props.selected} doc={document} path={props.selected} scale={scale}
                  fresh={() => displayedDesign() === design && current.current.selected === props.selected &&
                    getNode(current.current.latestDesign?.() ?? design, props.selected) === resizeNode}
                  start={() => current.current.onBoxResizeStart?.(boxScope)}
                  preview={patch => current.current.onBoxResizePreview?.(props.selected, patch && Object.fromEntries(boxValues(patch)))}
                  commit={patch => {
                    const latest = current.current.latestDesign?.();
                    if (!latest || current.current.selected !== props.selected || getNode(latest, props.selected) !== resizeNode) return;
                    const next = boxValues(patch).reduce((draft, [key, value]) => setProp(draft, props.selected, key, value), latest);
                    if (next !== latest) current.current.onBoxResize?.(next);
                  }} />
              </Suspense>}
            {!props.previewOnly && ready && document && !context && !writing.active && !props.view && resizeNode &&
              resizeNode.type === "image" && !inGallery(design, props.selected) && <Suspense fallback={null}>
                <ImageResizeHandles key={props.selected} doc={document} path={props.selected} node={resizeNode} device={boxScope} scale={scale}
                  fresh={() => displayedDesign() === design && current.current.selected === props.selected &&
                    getNode(current.current.latestDesign?.() ?? design, props.selected) === resizeNode}
                  start={() => current.current.onBoxResizeStart?.(boxScope)}
                  preview={values => current.current.onBoxResizePreview?.(props.selected, values)}
                  commit={values => {
                    const latest = current.current.latestDesign?.();
                    if (!latest || current.current.selected !== props.selected || getNode(latest, props.selected) !== resizeNode) return;
                    const next = Object.entries(values).reduce((draft, [key, value]) => setProp(draft, props.selected, key, value), latest);
                    if (next !== latest) current.current.onBoxResize?.(next);
                  }} />
              </Suspense>}
            {!props.previewOnly && ready && document && resizeRow && !context && !writing.active && props.onResizeColumns && (
              <ColumnPairHandles doc={document} design={design} rowPath={resizeRow} selection={props.selected}
                scale={scale} guideLines={layoutLines} refresh={requestPairHandles} fresh={() => !!displayedDesign()} commit={props.onResizeColumns} />
            )}
            {!props.previewOnly && ready && document && props.width >= 1024 && !context && !writing.active &&
              props.applyGridSpan && props.latestDesign && getNode(design, props.selected)?.props?.gridCell === "true" && <Suspense fallback={null}>
                <GridSpanHandle doc={document} design={design} selected={props.selected} scale={scale}
                  fresh={() => !!displayedDesign()} onOpen={setGridSpan} />
              </Suspense>}
            {gridSpan && props.latestDesign && props.applyGridSpan && <Suspense fallback={null}>
              <GridSpanDialog doc={design} {...gridSpan} latest={props.latestDesign}
                onApply={props.applyGridSpan} onClose={() => setGridSpan(undefined)} />
            </Suspense>}
            {ready && document && context && context.path === props.selected && (
              <CanvasContextMenu doc={document} frame={frame} point={context} scale={scale}
                onDismiss={() => setContext(null)} onAdd={props.onAddAt} onDelete={props.onDeleteAt}
                onMove={props.onMoveAt && moveAt} onAddColumn={columnMode !== "unavailable" ? addColumn : undefined}
                columnLimit={columnMode === "limit"} commands={context.path === props.selected ? props.contextCommands : undefined}
                onAddRow={props.onAddRow && rowOf(design, context.path).startsWith("page:") ? (path, side) => {
                  if (displayedDesign() && writingRef.current.finish()) props.onAddRow?.(path, side);
                } : undefined} />
            )}
            {!ready && !failed && <p className="canvas-status" role="status">{text("canvas.preparing")}</p>}
            {failed && (
              <div className="canvas-status" role="status">
                <span>{text(failed === "too-large" ? "canvas.tooLarge" : "canvas.unavailable")}</span>
                <button className="link" onClick={() => { setFailed(null); setRetry((n) => n + 1); }}>{text("canvas.retry")}</button>
              </div>
            )}
          </div>
        </div>
      </div>
      {props.actionSlot && !props.previewOnly && ready && document && !writing.active && hasQuickActions && props.selected &&
        createPortal(
          <CanvasActions path={props.selected} kind={selectedKind}
            onAdd={props.onAddAt} onDelete={props.onDeleteAt}
            onMove={props.onMoveAt && moveAt}
            onDragStart={props.dragMove && ((event) => {
              const design = displayedDesign();
              if (design) props.dragMove?.begin(event, props.selected, design);
              else { event.preventDefault(); props.onMoveAt?.(""); }
            })}
            onDragEnd={props.dragMove?.end} />,
          props.actionSlot,
        )}
      <CanvasWritingTools editor={writing} tokens={wordTokens(props.design)} dock={writingDock}
        onExpand={props.onOpenWriting && (() => {
          const path = writing.session.current?.path;
          // What is written so far stays; the larger editor continues from it.
          if (path && writing.finish()) props.onOpenWriting?.(path);
        })} />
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
  limit: number;
  onMove: (v: number) => void;
  onRemove: () => void;
}) {
  const { text, number } = useText();
  const x = props.axis === "x";
  const bound = (value: number) => Math.max(0, Math.min(value, props.limit));
  return (
    <div
      className={`guide guide-${props.axis}`}
      style={x ? { left: props.pos - 2 } : { top: props.pos - 2 }}
      title={text("canvas.guide", { axis: props.axis, position: number.format(props.at) })}
      data-guide={`${props.axis}:${props.at}`}
      tabIndex={0}
      role="slider"
      aria-orientation={x ? "horizontal" : "vertical"}
      aria-valuemin={0}
      aria-valuenow={props.at}
      aria-valuemax={props.limit}
      aria-label={text("canvas.guide", { axis: props.axis, position: number.format(props.at) })}
      onKeyDown={(event) => {
        const delta = x ? { ArrowLeft: -1, ArrowRight: 1 } : { ArrowUp: -1, ArrowDown: 1 };
        const step = delta[event.key as keyof typeof delta];
        if (event.key === "Delete" || event.key === "Backspace") {
          event.preventDefault();
          event.stopPropagation();
          props.onRemove();
        } else if (step) {
          event.preventDefault();
          props.onMove(bound(props.at + step * (event.shiftKey ? 10 : 1)));
        }
      }}
      onDoubleClick={props.onRemove}
      onPointerDown={(e) => {
        const el = e.currentTarget;
        el.setPointerCapture(e.pointerId);
        const from = x ? e.clientX : e.clientY;
        const at = props.at;
        const move = (m: PointerEvent) =>
          props.onMove(bound(Math.round(at + ((x ? m.clientX : m.clientY) - from) / props.scale)));
        const up = () => {
          el.removeEventListener("pointermove", move);
          el.removeEventListener("pointerup", up);
          el.removeEventListener("pointercancel", up);
        };
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerup", up);
        el.addEventListener("pointercancel", up);
      }}
    />
  );
}

export default Canvas;
