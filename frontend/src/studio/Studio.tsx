import type { GapInsertion } from "./sectionGap";
import type { SectionWrite } from "./trayCommit";
import type { PairPlan } from "./columnPairResize";
import type { ColumnWidthMode, ColumnWidthRequest } from "./ColumnDistributionDialog";
import { changeListLevel, nudgeListItem } from "./listEditing";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { askConfirm } from "../dialogs";
import { getPrefs, setPrefs, usePrefs } from "../prefs";
import { projectPanels, sellingProduct, useAddOnExtras, type ExtraPanel } from "./addOnExtras";
import type { PaidAnchor, PaidSubject } from "./PaidTip";
import { PaidTools, toolsPermission, type ToolLock } from "./paidTools";
import { previewStyleDevice, type InspectorView } from "./styles";
import { copyNode, portableDividerCopy, readClipboard } from "./clipboard";
import { Desktop, errorMessage, fromDoc, toDoc, type Issue, type Workspace } from "../api";
import { shell } from "../shell";
import { AssetsContext, useAssets } from "./assets";
import { FileMenu, LiveQuick, type Pane } from "./FileMenu";
import type { Guides } from "./Canvas";
import { readLayoutGuideMargins, type LayoutGuideMargins } from "./layoutGuide";
import type { ColumnSide } from "./columnSelection";
import type { RowSide } from "./adjacentRows";
import type { GridGapGuide } from "./gridGapGuides";
import { moveWorkspaceFocus } from "./workspaceFocus";
import { useRovingButtons } from "./rovingButtons";
import { sameMeasurement, type RenderedElement } from "./measurements";
import {
  alternateLanguage,
  primaryLanguage,
  duplicate,
  getNode,
  insert,
  insertAfter, insertNear,
  insertable,
  issuesAt,
  moveTo,
  type MovePosition,
  partRefs,
  postTemplate,
  formAround,
  parentOf,
  parsePath,
  remove,
  removePage,
  templateFor,
  sameNode,
  setProp,
  spec,
  updateNode,
  wordTokens,
  type Doc,
  type DNode,
  type PostView,
} from "./doc";
import { useText } from "../i18n/InterfaceLanguage";
import type { Message } from "../i18n/messages";
import { Icon, type IconName } from "./icons";
import { ready } from "./ready";
import { noOutlineFilter, OutlineSearch, PageOutline, type OutlineFilter } from "./Outline";
import { isPageItem, openItemKey, outlineItems, outlineLanguages, pageShowing, type OutlineItem } from "./outlineItems";
import { useLive, type LiveProblem } from "./live";
import { continuesDrag } from "./dragEdit";
import { snapshotKey, stageEditorDraft, useAutosave, type SaveState } from "./useAutosave";
import { closeSettleMs, nativeInputQuietMs, settleNativeInput } from "./nativeInput";
import { giveShutdownSaveOpportunity } from "./shutdownSave";
import { draftPrefix, readBrowserDrafts, writeBrowserDraft, type BrowserDraft } from "./browserDrafts";
import { Ribbon, type Group } from "./Ribbon";
import { panelIcons, panelTitles } from "./panelCatalog";
import type { WriterEdit, WritingValue } from "./TextWriting";
import { writeCopy, type Words } from "./canvasCopy";
import { languagesOn } from "./translations";
import { richTypes } from "./richtext";
import { ToolDialog } from "./ToolDialog";
import type { ColumnRemoval } from "./columnRemoval";
import { createDragMove } from "./dragMove";
import { containerPlacement } from "./containerPlacement";
import { studioTabs, type Panel } from "./tabs";
import { alternateImageTextRun, imageTextContinuation, imageTextRun, imageTextSelection, setImageTextContinuation } from "./imageTextModel";

// These change the page only once something is chosen, so they end with Cancel.
const pickers: readonly string[] = ["containers", "shapes", "hero-patterns", "section-library", "divider-gallery"];

const AddPageDialog = lazy(() => import("./AddPageDialog"));
const NodeOutline = lazy(() => import("./NodeOutline"));
const OutlineSplitter = lazy(() => import("./OutlineSplitter"));
const InspectorResizer = lazy(() => import("./InspectorResizer"));
const OutlineHelp = lazy(() => import("./OutlineSplitter").then(m => ({ default: m.OutlineHelp })));
const OutlineSpread = lazy(() => import("./OutlineSplitter").then(m => ({ default: m.OutlineSpread })));
const StructureTool = lazy(() => import("./StructureTool"));
const ExpandedTextWriter = lazy(() => import("./ExpandedTextWriter"));
const WriterRecoveryNotice = lazy(() => import("./WriterRecoveryNotice"));
const BrowserDraftChooser = lazy(() => import("./BrowserDraftChooser"));
const ConflictReview = lazy(() => import("./ConflictReview"));
const GridDataDialog = lazy(() => import("./GridDataDialog"));
const SpreadsheetPasteDialog = lazy(() => import("./SpreadsheetPasteDialog"));
const ListPasteDialog = lazy(() => import("./ListPasteDialog"));
const ListStylesDialog = lazy(() => import("./ListStylesDialog"));
const LayoutGuideDialog = lazy(() => import("./LayoutGuideDialog"));
const CanvasWidthControl = lazy(() => import("./CanvasWidthDialog"));
const PrefsDialog = lazy(() => import("../PrefsDialog"));
const LibraryDialog = lazy(() => import("./LibraryDialog"));
const ImageSourceDialog = lazy(() => import("./ImageSourceDialog"));
const ExportDialog = lazy(() => import("./ExportDialog"));
const LiveStatusDialogs = lazy(() => import("./LiveStatusDialogs"));
import { sectionSelection } from "./sectionModel";
import "./canvas-bar.css";


const ElementSource = lazy(() => import("./ElementSource"));
const MoveDialog = lazy(() => import("./MoveDialog"));
const ImageTextLayout = lazy(() => import("./ImageTextLayout"));
const ShapePicker = lazy(() => import("./ShapePicker"));
const Canvas = lazy(() => import("./Canvas"));
const LanguageBar = lazy(() => import("./LanguageBar"));
const ContainerPicker = lazy(() => import("./ContainerPicker"));
const ColumnDistributionDialog = lazy(() => import("./ColumnDistributionDialog"));
const ColumnRemovalDialog = lazy(() => import("./ColumnRemovalDialog"));
const DesktopProjectHeader = lazy(() => import("./DesktopProjectHeader"));
const PluginStudio = lazy(() => import("./PluginStudio"));
const FindSetting = lazy(() => import("./InspectorFind"));
const NodeInspector = lazy(() => import("./Inspector"));
const SitePanel = lazy(() => import("./panels"));
const PageSettings = lazy(() => import("./PageSettings"));
const DividerGallery = lazy(() => import("./DividerGallery"));
const SectionLibraryTool = lazy(() => import("./SectionLibraryTool"));
const TemplateLibraryTool = lazy(() => import("./TemplateLibraryTool"));
const HeroPatterns = lazy(() => import("./HeroPatterns"));
const PaidTip = lazy(() => import("./PaidTip"));
const ProjectPanel = lazy(() => import("./ProjectPanel"));
const PlansInStudio = lazy(() => import("./PlansInStudio"));

// Studio is laid out like a desktop site builder (docs/STUDIO-RIBBON.md):
// a ribbon of site-region tabs over an outline (pages, templates, parts),
// the canvas with device tabs, and an inspector for the selection. Edits
// are local and autosaved. The same renderer updates the canvas independently
// of the disk save and the home CMS live preview.

// LeaveGuard resolves true when Studio may close: pending edits are saved,
// or the user agreed to leave changes that cannot be saved.
type CloseOrigin = "native" | "shutdown";
type WriterAnchor = { path: string; node: DNode; base: Doc };
type WriterDraft = WriterAnchor & { write: WriterEdit };

const textFace = ({ tokens }: Doc, type: string) => tokens.fonts?.find((font) =>
  font.slug === (type === "heading" && tokens.base.headingFont || tokens.base.font))?.stack;

function writerSnapshot(latest: Doc, { path, node, base, write }: WriterDraft): Doc {
  // Never replace another node or an existing token with conflicting ink.
  return (sameNode(getNode(latest, path), node) && write(latest, path)) || write(base, path) || base;
}
export type LeaveGuard = (origin?: CloseOrigin) => Promise<boolean>;
export type StudioNav = "new" | "open" | { dir: string };
type StudioProps = {
  dir: string;
  onBack: () => void;
  // onNavigate leaves Studio for the new-project wizard or another project.
  onNavigate: (to: StudioNav) => void;
  guard: { current: LeaveGuard | null };
};

const HISTORY = 50;
// Canvas widths: each sits inside one style range (phone below 600px,
// tablet from 600px, desktop from 1024px), scaled to fit the stage.
const devices: { label: Message; width: number; icon: IconName }[] = [
  { label: "studio.device.desktop", width: 1280, icon: "desktop" },
  { label: "studio.device.tablet", width: 820, icon: "tablet" },
  { label: "studio.device.mobile", width: 390, icon: "phone" },
];

const zoomLevels = [25, 50, 75, 100, 125, 150, 200];

export function Studio(props: StudioProps) {
  const { number, text, caption, locale } = useText();
  const [ws, setWs] = useState<Workspace | null>(null);
  const [doc, setDocState] = useState<Doc | null>(null);
  // Save responses advance the disk revision, but are not a second edit.
  const [canvasDesign, setCanvasDesign] = useState<Doc | null>(null);
  const [past, setPast] = useState<Doc[]>([]);
  const [future, setFuture] = useState<Doc[]>([]);
  const [conflictReview, setConflictReview] = useState<Doc | null>(null);
  const [conflictError, setConflictError] = useState("");
  const resolving = useRef(false);
  const [resolvingConflict, setResolvingConflict] = useState(false);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [message, setMessage] = useState("");
  const [pageId, setPageId] = useState("");
  // The language the canvas shows pages in; "" is the site's own.
  const [language, setLanguage] = useState("");
  const [selected, setSelectedState] = useState("");
  type RangeCapture = NonNullable<ReturnType<typeof import("./blockGrouping").captureGroupingRange>>;
  const [blockRange, setBlockRange] = useState<{ anchor: string; end: string; capture: RangeCapture } | null>(null);
  const groupingToken = useRef(0);
  const clearBlockRange = useCallback(() => {
    groupingToken.current++;
    setBlockRange(null);
  }, []);
  const [gridGapGuide, setGridGapGuide] = useState<GridGapGuide | null>(null);
  const [imageInsert, setImageInsert] = useState<{ anchor: string; fallback: string; type?: "image" | "site-logo"; exact?: boolean; index?: number } | null>(null);
  const finishCanvasWriting = useRef<() => boolean>();
  const canvasText = useRef<((path: string) => void)>();
  const [textDraft, setTextDraft] = useState<WriterAnchor | null>(null);
  const expandedWriting = useRef<WriterDraft>();
  const [writingExitBlocked, setWritingExitBlocked] = useState(false);
  const recoveredOriginal = useRef<Doc>();
  const [source, setSource] = useState<{ design: Doc; pageId: string; view: PostView; path: string } | null>(null);
  const [inspectorView, setInspectorView] = useState<InspectorView>({ tab: "content", device: "", folds: {} });
  const updateInspectorView = (patch: Partial<InspectorView>) => setInspectorView((previous) => ({
    // Going to a tab is the end of a search.
    ...previous, ...(patch.tab ? { find: "", changedOnly: false } : {}), ...patch, folds: patch.folds ? { ...previous.folds, ...patch.folds } : previous.folds,
  }));
  const [boxPreview, setBoxPreview] = useState<{ path: string; values: Record<string, string> }>();
  const [rendered, setRendered] = useState<RenderedElement | null>(null);
  const onMeasure = useCallback((next: RenderedElement | null) => {
    setRendered((previous) => sameMeasurement(previous, next) ? previous : next);
  }, []);
  // postView shows a post template on the canvas with sample posts (S7).
  const [postView, setPostViewState] = useState<PostView>("");
  useEffect(() => setPostViewState(""), [pageId]);
  const [tool, setTool] = useState<{ panel: Panel | "containers" | "hero-patterns" | "template-gallery" | "section-library" | "divider-gallery" | "shapes"; insertAt?: GapInsertion; dividerOriginal?: DNode; sectionFlow?: true; section?: ReturnType<typeof sectionSelection>; focusId?: string; columnsOnly?: boolean; anchor?: string; menuId?: string; partId?: string; pageId?: string } | null>(null);
  const [device, setDevice] = useState(1280);
  const [zoom, setZoom] = useState<number | null>(null);
  const [scale, setScale] = useState(1);
  const [actionSlot, setActionSlot] = useState<HTMLElement | null>(null);
  const placeGuide = useRef<((axis: keyof Guides) => void)>();

  const stepZoom = (direction: -1 | 1) => {
    const percent = zoom ?? Math.round(scale * 100);
    const next = direction < 0 ? [...zoomLevels].reverse().find((level) => level < percent) : zoomLevels.find((level) => level > percent);
    if (next !== undefined) setZoom(next);
  };
  // Side panels fold away so the canvas can take the whole width, as in
  // the reference. Ribbon tool dialogs leave this view preference alone.
  const [canvasFocus, setCanvasFocus] = useState(false);
  const [showPages, setShowPages] = useState(true);
  const outlineRows = useRef<HTMLElement>(null);
  const [outlineSpread, setOutlineSpread] = useState({ open: false, count: 0 });
  const pointedElement = useRef<Element>();
  // A row under the pointer shows where its element is on the canvas.
  const pointAtElement = (row?: Element | null) => {
    const path = row?.querySelector("[data-outline-path]")?.getAttribute("data-outline-path");
    const element = path && outlineRows.current?.ownerDocument.querySelector<HTMLIFrameElement>("iframe.canvas")
      ?.contentDocument?.querySelector(`[data-studiora="${CSS.escape(path)}"]`) || undefined;
    if (pointedElement.current === element) return;
    pointedElement.current?.removeAttribute("data-studiora-host-hovered");
    element?.setAttribute("data-studiora-host-hovered", "");
    pointedElement.current = element;
  };
  const [showInspector, setShowInspector] = useState(true);
  const narrowWorkspace = useRef(false);
  const [previousPanels, setPreviousPanels] = useState<[boolean, boolean, boolean]>();
  useEffect(() => {
    const windowWidth = window.matchMedia("(max-width: 760px)");
    const adjust = () => {
      const wasNarrow = narrowWorkspace.current;
      narrowWorkspace.current = windowWidth.matches;
      if (wasNarrow !== windowWidth.matches) setPreviousPanels(undefined);
      if (windowWidth.matches && !wasNarrow) {
        setShowPages(false);
        setShowInspector(false);
      }
    };
    adjust();
    windowWidth.addEventListener("change", adjust);
    return () => windowWidth.removeEventListener("change", adjust);
  }, []);
  // Once another panel action changes the restored arrangement, don't offer a
  // stale undo. Selection alone does not invalidate a still-default arrangement.
  useEffect(() => {
    const open = !narrowWorkspace.current;
    if (previousPanels && (canvasFocus || showPages !== open || showInspector !== open)) setPreviousPanels(undefined);
  }, [previousPanels, canvasFocus, showPages, showInspector]);
  const showOutline = useCallback(() => {
    if (narrowWorkspace.current) setShowInspector(false);
    setShowPages(true);
  }, []);
  const showProperties = useCallback(() => {
    if (narrowWorkspace.current) setShowPages(false);
    setShowInspector(true);
  }, []);

  const [pageFilter, setPageFilter] = useState<OutlineFilter>(noOutlineFilter);
  const [addingPage, setAddingPage] = useState(false);
  const [elementSearch, setElementSearch] = useState({ pageId: "", value: "" });
  // Rulers, guides and grid: switched on and off from the bottom bar, kept per
  // project on this computer (they are a working aid, not part of the design).
  const viewKey = `studiora.view.${props.dir}`;
  const [view, setView] = useState<{ rulers: boolean; guidesOn: boolean; guides: Guides; gridOn: boolean; layoutGuideOn: boolean; layoutGuideMargins: LayoutGuideMargins }>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(viewKey) ?? "");
      if (v && Array.isArray(v.guides?.x) && Array.isArray(v.guides?.y)) return { ...v, gridOn: v.gridOn === true, layoutGuideOn: v.layoutGuideOn === true, layoutGuideMargins: readLayoutGuideMargins(v.layoutGuideMargins) };
    } catch {
      /* first visit */
    }
    const p = getPrefs();
    return { rulers: p.rulers, guidesOn: p.guides, guides: { x: [], y: [] }, gridOn: false, layoutGuideOn: false, layoutGuideMargins: readLayoutGuideMargins(null) };
  });
  useEffect(() => {
    localStorage.setItem(viewKey, JSON.stringify(view));
  }, [viewKey, view]);
  const [tab, setTab] = useState("general");
  const [fileOpen, setFileOpen] = useState(false);
  const [filePane, setFilePane] = useState<Pane>("recent");
  const [palette, setPalette] = useState(false);
  const [layoutGuideOpen, setLayoutGuideOpen] = useState(false);
  const toggleLayoutGuide = useCallback(() => setView(previous => ({ ...previous, layoutGuideOn: !previous.layoutGuideOn })), []);
  const [prefsOpen, setPrefsOpen] = useState(false);
  // Preview right to left (R24): the canvas only, never the design.
  const [rtlPreview, setRtlPreview] = useState(false);
  // The copied element (R23); another window or project may change it.
  const [clip, setClip] = useState(readClipboard);
  useEffect(() => {
    const onStorage = (e: StorageEvent) => e.key === "studiora.clipboard" && setClip(readClipboard());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const prefs = usePrefs();
  const [exporting, setExporting] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [liveError, setLiveError] = useState<LiveProblem | null>(null);
  const [browser, setBrowser] = useState<boolean | null>(null);
  const [browserDrafts, setBrowserDrafts] = useState<BrowserDraft[]>([]);
  const [browserDraftsOpen, setBrowserDraftsOpen] = useState(false);
  const journalID = useRef<string>();
  const openedBrowserDraft = useRef<BrowserDraft>();
  const journalWarned = useRef(false);
  const lastJournalDoc = useRef<Doc>();
  const journalIncludesExpanded = useRef(false);
  const projectID = ws?.manifest.id;
  const journalPrefix = projectID ? draftPrefix(props.dir, projectID) : "";
  const docRef = useRef<Doc | null>(null);
  const trayWriting = useRef(false);
  const [trayBusy, setTrayBusy] = useState(false);
  const designRef = useRef<Doc | null>(null);
  const [savingBeforeLeave, setSavingBeforeLeave] = useState(false);
  // Refusing to close is not an autosave failure. A successful autosave
  // must not erase the reason the window stayed open.
  const [closeNotice, setCloseNotice] = useState("");
  type InterruptedDraft = NonNullable<Awaited<ReturnType<typeof Desktop.LatestInterruptedDraft>>>;
  const [interrupted, setInterrupted] = useState<{ dir: string; record: InterruptedDraft } | null>(null);
  const recoveryDismissKey = projectID ? `studiora.interrupted.${projectID}:${props.dir}` : "";
  const [reviewingInterrupted, setReviewingInterrupted] = useState(false);
  const lastAuthoredAt = useRef(-Infinity);
  const { status, statusRef, failedWriteSerial, edit: scheduleSave, reset: resetSave, holdDraft, requestSave } = useAutosave({
    dir: props.dir, delay: prefs.autosaveMs, docRef, commitRevision: setDocState, setIssues, setMessage,
  });
  const home = ws?.targets?.find((t) => t.home);
  const live = useLive(props.dir, setLiveError, !!home?.live);
  const cancelLiveCheck = useRef(live.cancel);
  cancelLiveCheck.current = live.cancel;
  const assets = useAssets(props.dir, ws?.manifest.id ?? "", doc?.revision ?? 0);

  useEffect(() => {
    shell().then((s) => setBrowser(s.browser));
  }, []);

  const pendingClose = useCallback(() => {
    const state = statusRef.current;
    return trayWriting.current || !!expandedWriting.current || (state === "recovered"
      ? recoveredOriginal.current !== docRef.current : state !== "saved");
  }, [statusRef]);
  const keepBrowserDraft = useCallback((includeExpanded = true) => {
    let draft = docRef.current;
    const staged = includeExpanded ? expandedWriting.current : undefined;
    const state = statusRef.current;
    if (!browser || !journalPrefix || !draft) return;
    if (!staged && (state === "saved" || (state === "recovered" && recoveredOriginal.current === draft))) return;
    if (staged) draft = writerSnapshot(draft, staged);
    if (lastJournalDoc.current === draft) return;
    try {
      journalID.current ??= window.crypto.getRandomValues(new Uint32Array(4)).join("-");
      writeBrowserDraft(localStorage, journalPrefix + journalID.current, draft);
      lastJournalDoc.current = draft;
      journalIncludesExpanded.current = !!staged;
    } catch {
      if (!journalWarned.current) setMessage(text("studio.browserDraftFailed"));
      journalWarned.current = true;
    }
  }, [browser, journalPrefix, statusRef, text]);
  const openExpandedWriter = (path: string) => {
    const base = docRef.current;
    const node = base && getNode(base, path);
    if (node && richTypes.has(node.type)) setTextDraft({ path, node, base });
  };
  const closeExpandedWriter = () => {
    expandedWriting.current = undefined;
    setCloseNotice("");
    setWritingExitBlocked(false);
    setTextDraft(null);
    if (!journalIncludesExpanded.current || !journalID.current) return;
    try {
      localStorage.removeItem(journalPrefix + journalID.current);
      lastJournalDoc.current = undefined;
      journalIncludesExpanded.current = false;
      keepBrowserDraft(false);
    } catch {
      // Do not make a failed cleanup block closing an editor.
    }
  };

  useEffect(() => {
    if (!browser || !journalPrefix || !doc) return;
    if (status !== "saved") {
      // Coalesce applied edits off the typing path; the expanded editor
      // also gets a synchronous checkpoint when its tab is leaving.
      const timer = setTimeout(() => keepBrowserDraft(false), 450);
      return () => clearTimeout(timer);
    }
    try {
      const entries = readBrowserDrafts(localStorage, journalPrefix);
      if (!entries.length) { setBrowserDrafts([]); return; }
      const disk = snapshotKey(doc);
      const own = journalPrefix + journalID.current;
      const opened = openedBrowserDraft.current;
      const settled = new Set<string>();
      for (const entry of entries) {
        const superseded = opened && entry.key === opened.key && entry.at === opened.at &&
          entry.doc.revision === opened.doc.revision && snapshotKey(entry.doc) === snapshotKey(opened.doc);
        const writerCopy = entry.key === own && journalIncludesExpanded.current && !!expandedWriting.current;
        if (superseded || (entry.key === own && !writerCopy && snapshotKey(entry.doc) === disk)) {
          localStorage.removeItem(entry.key);
          settled.add(entry.key);
        }
      }
      openedBrowserDraft.current = undefined;
      setBrowserDrafts(entries.filter((entry) => !settled.has(entry.key) && entry.key !== own && snapshotKey(entry.doc) !== disk));
    } catch {
      // Lack of browser storage should not block opening a saved project.
    }
  }, [browser, doc, journalPrefix, keepBrowserDraft, status]);

  // A browser cannot await a Go request once its tab is gone. Retain the
  // current draft before prompting, then also try to flush it to the project.
  useEffect(() => {
    if (!browser) return;
    const leaving = (event: BeforeUnloadEvent) => {
      if (!pendingClose()) return;
      keepBrowserDraft();
      if (!trayWriting.current && !expandedWriting.current && statusRef.current !== "recovered") requestSave();
      event.preventDefault();
      event.returnValue = true;
    };
    const hide = () => {
      if (document.visibilityState !== "hidden") return;
      keepBrowserDraft(false);
      if (!trayWriting.current && !expandedWriting.current && statusRef.current !== "recovered") requestSave();
    };
    window.addEventListener("beforeunload", leaving);
    const checkpoint = () => keepBrowserDraft();
    window.addEventListener("pagehide", checkpoint);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("beforeunload", leaving);
      window.removeEventListener("pagehide", checkpoint);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [browser, keepBrowserDraft, pendingClose, requestSave, statusRef]);

  // The inspector is driven by the canvas or outline selection only.
  const setSelected = useCallback((path: string) => {
    clearBlockRange();
    setSelectedState(path);
    if (path && !canvasFocus) showProperties();
  }, [canvasFocus, clearBlockRange, showProperties]);

  // Project navigation and the native window both await the same guard.
  const { guard } = props;
  useEffect(() => {
    let pending: Promise<boolean> | null = null;
    let shutdownPending: Promise<boolean> | null = null;
    let closePrompt: AbortController | null = null;
    const confirmLeave = (message: string, ok: string) => {
      const controller = new AbortController();
      closePrompt = controller;
      return askConfirm(message, { ok, signal: controller.signal }).finally(() => {
        if (closePrompt === controller) closePrompt = null;
      });
    };
    const canLeave = () => statusRef.current === "saved" ||
      (statusRef.current === "recovered" && recoveredOriginal.current === docRef.current);
    const preserveForShutdown = async () => {
      if (trayWriting.current) { setCloseNotice(text("sections.traySaving")); return false; }
      const alreadyClosing = pending !== null;
      closePrompt?.abort();
      const settled = async () => await settleNativeInput(() => lastAuthoredAt.current) &&
        (expandedWriting.current || finishCanvasWriting.current?.() !== false);
      if (!(await settled())) {
        setCloseNotice(text("studio.nativeCloseWhileTyping"));
        return false;
      }
      if (!expandedWriting.current) {
        await giveShutdownSaveOpportunity(
          () => ({ state: statusRef.current, failureSerial: failedWriteSerial.current }),
          requestSave, alreadyClosing,
        );
        // Late keystrokes can arrive while the attempted write is in flight.
        if (performance.now() - lastAuthoredAt.current < nativeInputQuietMs && !(await settled())) {
          setCloseNotice(text("studio.nativeCloseWhileTyping"));
          return false;
        }
      }
      const staged = expandedWriting.current;
      if (staged || !canLeave()) {
        const latest = docRef.current;
        if (!latest) return false;
        const draft = staged ? writerSnapshot(latest, staged) : latest;
        try {
          await Desktop.KeepInterruptedDraft(props.dir, text("studio.conflictLocalCopy"), fromDoc(draft));
        } catch (cause) {
          if (staged || !canLeave()) {
            setCloseNotice(text("studio.closeRecoveryFailed", { reason: errorMessage(cause) }));
            return false;
          }
        }
        if (expandedWriting.current !== staged || (docRef.current !== latest && (staged || !canLeave()))) {
          setCloseNotice(text("studio.nativeCloseWhileTyping"));
          return false;
        }
      }
      if (trayWriting.current) return false;
      cancelLiveCheck.current();
      return true;
    };
    const check = async (origin?: "native") => {
      if (trayWriting.current) { setCloseNotice(text("sections.traySaving")); return false; }
      setCloseNotice("");
      const active = document.activeElement;
      const recent = () => performance.now() - lastAuthoredAt.current < nativeInputQuietMs;
      const nativeInput = origin === "native" && (recent() ||
        (active instanceof HTMLElement && active.matches('input, textarea, iframe, [contenteditable="true"]')));
      if (!expandedWriting.current && nativeInput && !(await settleNativeInput(() => lastAuthoredAt.current, closeSettleMs, Desktop.NativeCloseReady))) {
        setCloseNotice(text("studio.nativeCloseWhileTyping"));
        return false;
      }
      if (expandedWriting.current) {
        setWritingExitBlocked(true);
        return false;
      }
      if (finishCanvasWriting.current?.() === false) return false;
      const firstFailure = failedWriteSerial.current;
      if (statusRef.current === "dirty" || statusRef.current === "saving") setSavingBeforeLeave(true);
      if (statusRef.current !== "recovered") requestSave();
      for (let waited = 0; waited < 15_000; waited += 100) {
        const s = statusRef.current;
        if (s === "saved" || (s === "recovered" && recoveredOriginal.current === docRef.current)) {
          if (!nativeInput || !recent()) {
            if (trayWriting.current) return false;
            cancelLiveCheck.current();
            return true;
          }
          await new Promise((r) => setTimeout(r, 100));
          continue;
        }
        if (failedWriteSerial.current !== firstFailure || (s !== "dirty" && s !== "saving")) break;
        await new Promise((r) => setTimeout(r, 100));
      }
      setSavingBeforeLeave(false);
      if (shutdownPending) return false;
      const leave = await confirmLeave(text("studio.closeDraftPrompt"), text("studio.keepDraftAndLeave"));
      if (!leave) return false;
      // The ref may change again while the recovery write is in flight.
      const isSaved = () => statusRef.current === "saved";
      // The normal retry can succeed while the author is reading the prompt.
      if (isSaved()) {
        cancelLiveCheck.current();
        return true;
      }
      const latest = docRef.current;
      if (!latest) return false;
      try {
        await Desktop.KeepDraft(props.dir, text("studio.conflictLocalCopy"), fromDoc(latest));
        // A later edit made while writing the copy needs its own protection.
        if (docRef.current !== latest && !isSaved()) return false;
        cancelLiveCheck.current();
        return true;
      } catch (cause) {
        if (canLeave()) {
          cancelLiveCheck.current();
          return true;
        }
        setCloseNotice(text("studio.closeRecoveryFailed", { reason: errorMessage(cause) }));
        if (browser || shutdownPending || !await confirmLeave(text("studio.closeRecoveryElsewhere"), text("studio.saveRecoveryElsewhere"))) return false;
        const current = docRef.current;
        if (!current) return false;
        try {
          const copy = await Desktop.SaveRecoveryElsewhere(text("studio.saveRecoveryElsewhere"), fromDoc(current));
          if (!copy) return false;
          if (docRef.current !== current && !canLeave()) {
            setCloseNotice(text("studio.nativeCloseWhileTyping"));
            return false;
          }
          cancelLiveCheck.current();
          return true;
        } catch (fallback) {
          setCloseNotice(text("studio.closeRecoveryFailed", { reason: errorMessage(fallback) }));
          return false;
        }
      }
    };
    guard.current = (origin) => origin === "shutdown"
      ? shutdownPending ?? (shutdownPending = preserveForShutdown().finally(() => { shutdownPending = null; }))
      : pending ?? (pending = check(origin).finally(() => {
        pending = null;
        setSavingBeforeLeave(false);
      }));
    return () => {
      closePrompt?.abort();
      guard.current = null;
    };
  }, [browser, failedWriteSerial, guard, props.dir, requestSave, statusRef, text]);

  const load = useCallback(async () => {
    try {
      const w = await Desktop.LoadWorkspace(props.dir);
      const d = toDoc(w.design);
      setWs(w);
      docRef.current = d;
      setDocState(d);
      designRef.current = d;
      setCanvasDesign(d);
      setPast([]);
      setFuture([]);
      resetSave();
      setIssues([]);
      setPageId((cur) => cur || d?.pages?.find((p) => p.home)?.id || d?.pages?.[0]?.id || "");
      document.title = `${w.manifest.name} — Studiora`;
    } catch (e) {
      setLoadError(errorMessage(e));
    }
  }, [props.dir, resetSave]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    let active = true;
    if (browser !== false || ws?.dir !== props.dir || !recoveryDismissKey) return;
    void Desktop.LatestInterruptedDraft(props.dir).then((record) => {
      if (!active) return;
      let dismissed = false;
      try { dismissed = !!record && localStorage.getItem(recoveryDismissKey) === record.id; }
      catch { /* Unavailable storage must not hide a recoverable draft. */ }
      setInterrupted(record && !dismissed ? { dir: props.dir, record } : null);
    }).catch((cause) => {
      if (active) setMessage(errorMessage(cause));
    });
    return () => { active = false; };
  }, [browser, props.dir, recoveryDismissKey, ws?.dir]);

  const showRecovered = (next: Doc, previous: Doc) => {
    docRef.current = next;
    designRef.current = next;
    setDocState(next);
    setCanvasDesign(next);
    setPast((items) => [...items.slice(-(HISTORY - 1)), previous]);
    setFuture([]);
    setIssues([]);
  };

  const { known: extrasKnown, panels: extraPanels, permissions } = useAddOnExtras();
  const designsLocked = extrasKnown && !extraPanels.some((panel) => panel.place === "sections");
  const toolState = !extrasKnown || permissions.includes(toolsPermission) ? "open" : prefs.showPaid ? "locked" : "hidden";
  const [paid, setPaid] = useState<{ thing: PaidSubject; anchor?: PaidAnchor } | null>(null);
  const lastUsed = useRef<PaidAnchor>();
  useEffect(() => {
    const remember = (e: Event) => {
      const target = e.target instanceof Element ? e.target.closest<HTMLElement>("button, label, select, input, [role=option]") : null;
      if (target) lastUsed.current = { element: target, box: target.getBoundingClientRect() };
    };
    const uses = ["click", "keydown", "change"];
    for (const use of uses) window.addEventListener(use, remember, true);
    return () => { for (const use of uses) window.removeEventListener(use, remember, true); };
  }, []);
  // After the menu or list that held the click has closed.
  const tools = useMemo<ToolLock>(() => ({ state: toolState, show: (thing) => { const anchor = lastUsed.current; setTimeout(() => setPaid({ thing, anchor })); } }), [toolState]);
  const [plansOpen, setPlansOpen] = useState(false);
  const closePlans = useCallback(() => setPlansOpen(false), []);
  const [projectPanel, setProjectPanel] = useState<ExtraPanel | null>(null);
  const seePlans = () => { setPaid(null); setFileOpen(false); setTool(null); setPlansOpen(true); };
  const dismissTool = () => { if (!trayWriting.current) setTool(null); };

  const commitSectionTray = async (original: Doc, proposal: SectionWrite) => {
    if (trayWriting.current || docRef.current !== original || expandedWriting.current) return "changed" as const;
    if (statusRef.current !== "saved") {
      if (statusRef.current === "dirty" || statusRef.current === "saving") requestSave();
      return "save-first" as const;
    }
    trayWriting.current = true;
    setTrayBusy(true);
    try {
      const { writeSection } = await import("./trayCommit");
      const result = await writeSection(props.dir, original, proposal, () => docRef.current);
      if (result.kind === "committed") {
        showRecovered(result.doc, original);
        setSelected(result.path ?? "");
        resetSave();
        setCloseNotice("");
        setMessage(result.liveError ?? "");
        setTool(null);
      } else if (result.kind === "conflict" || result.hold) {
        holdDraft(true);
      }
      return result.kind;
    } catch {
      return "unverified" as const;
    } finally {
      trayWriting.current = false;
      setTrayBusy(false);
    }
  };

  const openBrowserDraft = (draft: BrowserDraft) => {
    const disk = docRef.current;
    if (!disk || statusRef.current !== "saved") return;
    openedBrowserDraft.current = draft;
    recoveredOriginal.current = draft.doc;
    showRecovered(draft.doc, disk);
    holdDraft(draft.doc.revision !== disk.revision);
    setBrowserDraftsOpen(false);
  };

  const openRecoveredVersion = async (id: string, checkInterruptedRevision = false) => {
    const current = docRef.current;
    if (!current || statusRef.current !== "saved") return false;
    try {
      const recovered = toDoc(await Desktop.ReadVersion(props.dir, id));
      if (!recovered || docRef.current !== current || statusRef.current !== "saved") return false;
      const requiresReview = checkInterruptedRevision && recovered.revision !== current.revision;
      // Keep the older base token until an explicit conflict choice. A
      // second interruption must not turn the old copy into a same-base draft.
      const held = requiresReview ? recovered : { ...recovered, revision: current.revision };
      recoveredOriginal.current = held;
      showRecovered(held, current);
      holdDraft(requiresReview);
      if (requiresReview) {
        setConflictError("");
        setConflictReview(current);
      }
      return true;
    } catch (cause) {
      setMessage(errorMessage(cause));
      return false;
    }
  };
  const reviewInterrupted = async () => {
    if (!interrupted || interrupted.dir !== props.dir || reviewingInterrupted) return;
    const id = interrupted.record.id;
    setReviewingInterrupted(true);
    try {
      if (await openRecoveredVersion(id, true)) setInterrupted((current) => current?.record.id === id ? null : current);
    } finally {
      setReviewingInterrupted(false);
    }
  };
  const dismissInterrupted = () => {
    if (!interrupted || interrupted.dir !== props.dir) return;
    try { localStorage.setItem(recoveryDismissKey, interrupted.record.id); }
    catch { /* The dismissal can still apply to this open editor. */ }
    setInterrupted(null);
  };

  const openConflict = async () => {
    if (statusRef.current !== "conflict") return;
    try {
      const remote = toDoc((await Desktop.LoadWorkspace(props.dir)).design);
      if (remote && statusRef.current === "conflict") {
        setTool(null);
        setConflictError("");
        setConflictReview(remote);
      }
    } catch (cause) {
      setMessage(errorMessage(cause));
    }
  };

  const resolveConflict = async (useMine: boolean) => {
    const draft = docRef.current;
    const reviewed = conflictReview;
    if (!draft || !reviewed || resolving.current || statusRef.current !== "conflict") return;
    resolving.current = true;
    setResolvingConflict(true);
    setConflictError("");
    const diskChanged = (remote: Doc) => {
      setConflictReview(remote);
      setConflictError(text("studio.conflictChanged"));
    };
    try {
      const current = toDoc((await Desktop.LoadWorkspace(props.dir)).design);
      if (!current) throw new Error(text("studio.conflictChanged"));
      if (current.revision !== reviewed.revision) { diskChanged(current); return; }
      if (useMine) {
        // Normal SaveDesign still checks the revision after the backup, so
        // a subsequent external write is not overwritten.
        const backup = await Desktop.SaveVersion(props.dir, text("studio.conflictSavedCopy"));
        if (backup.revision !== current.revision) {
          const newer = toDoc((await Desktop.LoadWorkspace(props.dir)).design);
          if (newer) diskChanged(newer);
          return;
        }
        if (docRef.current !== draft) return;
        const rebased = { ...draft, revision: current.revision };
        docRef.current = rebased;
        setDocState(rebased);
        resetSave();
        scheduleSave();
        requestSave();
      } else {
        // Do not replace any in-memory edits until a recovery write succeeded.
        await Desktop.KeepDraft(props.dir, text("studio.conflictLocalCopy"), fromDoc(draft));
        const workspace = await Desktop.LoadWorkspace(props.dir);
        const newest = toDoc(workspace.design);
        if (!newest) throw new Error(text("studio.conflictChanged"));
        if (newest.revision !== current.revision) { diskChanged(newest); return; }
        if (docRef.current !== draft) return;
        setWs(workspace);
        openedBrowserDraft.current = undefined;
        showRecovered(newest, draft);
        resetSave();
      }
      setConflictReview(null);
    } catch (cause) {
      setConflictError(errorMessage(cause));
    } finally {
      resolving.current = false;
      setResolvingConflict(false);
    }
  };

  // show puts a document on screen and schedules its save.
  const show = useCallback((draft: Doc) => {
    const next = stageEditorDraft(docRef, draft);
    lastAuthoredAt.current = performance.now();
    setCloseNotice("");
    setDocState(next);
    designRef.current = next;
    setCanvasDesign(next);
    scheduleSave();
  }, [scheduleSave]);

  // edit records an undo step and schedules a save.
  const edit = useCallback(
    (next: Doc, select?: string) => {
      if (trayWriting.current) return;
      const cur = docRef.current;
      // Dragging a number is one change, however many values it passes.
      if (cur && !continuesDrag()) setPast((p) => [...p.slice(-(HISTORY - 1)), cur]);
      setFuture([]);
      show(next);
      if (select !== undefined) setSelected(select);
    },
    [setSelected, show],
  );

  const applyCopy = (path: string, field: string, value: Words) => {
    const latest = docRef.current;
    const next = latest && page && writeCopy(latest, page.id, path, field, value, shownLanguage);
    if (next && next !== latest) edit(next);
  };
  const applyText = (path: string, value: WritingValue, original?: DNode) => {
    const latest = docRef.current;
    const node = latest && getNode(latest, path);
    if (!latest || !node || !richTypes.has(node.type) || (original && !sameNode(node, original)) ||
      ((node.props?.text ?? "") === value.text && (node.props?.rich ?? "") === value.rich)) return;
    edit(setProp(setProp(latest, path, "text", value.text), path, "rich", value.rich));
  };

  // Undo and redo keep the revision of the latest save, so the restored
  // document saves on top of it rather than conflicting with it.
  const undo = useCallback(() => {
    const cur = docRef.current;
    if (!past.length || !cur || trayWriting.current) return;
    clearBlockRange();
    setFuture((f) => [cur, ...f].slice(0, HISTORY));
    setPast(past.slice(0, -1));
    show({ ...past[past.length - 1], revision: cur.revision });
  }, [clearBlockRange, past, show]);

  const redo = useCallback(() => {
    const cur = docRef.current;
    if (!future.length || !cur || trayWriting.current) return;
    clearBlockRange();
    setPast((p) => [...p.slice(-(HISTORY - 1)), cur]);
    setFuture(future.slice(1));
    show({ ...future[0], revision: cur.revision });
  }, [clearBlockRange, future, show]);

  const resizeColumns = useCallback(async (plan: PairPlan, width: number) => {
    try {
      const { commitColumnPair } = await import("./columnPairResize");
      const current = docRef.current;
      const next = current && commitColumnPair(current, plan, width);
      if (next) edit(next);
    } catch (cause) {
      setMessage(errorMessage(cause));
    }
  }, [edit]);

  const addingLayout = useRef(false);
  const addColumnAt = useCallback(async (path: string, side: ColumnSide) => {
    const current = docRef.current;
    if (!current || addingLayout.current || trayWriting.current) return;
    addingLayout.current = true;
    try {
      const { prepareAdjacentColumn } = await import("./adjacentColumns");
      const inserted = await prepareAdjacentColumn(current, () => docRef.current, path, side, prefs.interfaceLocale);
      if (inserted === "stale") setMessage(text("canvas.selectionChanged"));
      else if (inserted) edit(inserted.doc, inserted.path);
    } catch (cause) {
      setMessage(errorMessage(cause));
    } finally {
      addingLayout.current = false;
    }
  }, [edit, prefs.interfaceLocale, text]);

  const addRowAt = useCallback(async (path: string, side: RowSide) => {
    const original = docRef.current;
    if (!original || addingLayout.current || trayWriting.current) return;
    addingLayout.current = true;
    try {
      const { prepareAdjacentRow } = await import("./adjacentRows");
      const inserted = prepareAdjacentRow(original, docRef.current, path, side);
      if (inserted === "stale") setMessage(text("canvas.selectionChanged"));
      else if (inserted === "width-sensitive") setMessage(caption(
        "Wrapping it would change how this row fills the page. Choose a standard-width row or use a vertical stack."));
      else if (typeof inserted === "string") setMessage(caption("This layout does not support adding a row beside the selection."));
      else { setMessage(""); edit(inserted.doc, inserted.path); }
    } catch (cause) {
      setMessage(errorMessage(cause));
    } finally {
      addingLayout.current = false;
    }
  }, [caption, edit, text]);

  const [columnDistribution, setColumnDistribution] = useState<ColumnWidthRequest | null>(null);
  const openColumnDistribution = useCallback((path: string, mode: ColumnWidthMode) => {
    if (docRef.current && !trayWriting.current) setColumnDistribution({ doc: docRef.current, path, mode });
  }, []);

  const deletingNode = useRef(false);
  const [columnRemoval, setColumnRemoval] = useState<ColumnRemoval | null>(null);
  const deleteNode = useCallback(async (path: string) => {
    if (!path || deletingNode.current) return;
    const current = docRef.current;
    const node = current && getNode(current, path);
    if (!current || !node) return;
    if (node.type === "column") {
      deletingNode.current = true;
      try {
        const { applyColumnRemoval, planColumnRemoval } = await import("./columnRemoval");
        const latest = docRef.current;
        if (!latest || !sameNode(getNode(latest, path), node)) {
          setMessage(text("canvas.selectionChanged"));
          return;
        }
        const plan = planColumnRemoval(latest, path);
        if (!plan?.destinations.length) setMessage(text("columnRemove.last"));
        else if (plan.filled) setColumnRemoval(plan);
        else {
          const result = applyColumnRemoval(latest, plan, { action: "delete" });
          if (result) edit(result.doc, result.path);
        }
      } catch (cause) {
        setMessage(errorMessage(cause));
      } finally {
        deletingNode.current = false;
      }
      return;
    }
    const restoreCanvas = document.activeElement?.closest(".canvas-actions") != null;
    deletingNode.current = true;
    try {
      if (node.children?.length && !(await askConfirm(text("canvas.deleteContainer"), {
        ok: text("history.delete"), danger: true,
      }))) return;
      const latest = docRef.current;
      // A confirmation must not delete a replacement now at that path.
      if (!latest || !sameNode(getNode(latest, path), node)) {
        setMessage(text("canvas.selectionChanged"));
        return;
      }
      const after = remove(latest, path);
      if (after === latest) return;
      edit(after, "");
      if (restoreCanvas) requestAnimationFrame(() => {
        const host = document.querySelector<HTMLElement>(".studio .canvas-input-plane");
        (host ?? document.querySelector<HTMLIFrameElement>(".studio iframe.canvas"))?.focus();
      });
    } finally {
      deletingNode.current = false;
    }
  }, [edit, text]);
  const nodeDeleteKey = useRef<() => void>(() => {});
  nodeDeleteKey.current = () => { if (selected) void deleteNode(selected); };

  const duplicateRowKey = useRef<(() => void) | null>(null);
  duplicateRowKey.current = selected && doc && getNode(doc, selected)?.type === "columns" ? () => {
    const r = duplicate(doc, selected);
    if (r) edit(r.doc, r.path);
  } : null;

  const canvasGroupingKey = useRef<(unwrap: boolean) => void>();
  const keys = useRef<{ undo: () => void; redo: () => void; copy?: () => void; paste?: () => void; pasteAfter?: () => void }>({ undo, redo });
  keys.current = { ...keys.current, undo, redo };
  const toggleRibbon = useCallback(() => {
    setPrefs({ ribbonCollapsed: !getPrefs().ribbonCollapsed });
  }, []);
  const onKey = useCallback((e: KeyboardEvent) => {
    if (trayWriting.current) return;
    const target = e.target as HTMLElement | null;
    if (e.key === "F1" && e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && !e.defaultPrevented &&
      !e.isComposing && !window.document.querySelector('dialog[open], [role="dialog"], [role="alertdialog"]')) {
      e.preventDefault();
      if (!e.repeat) {
        // Hiding the command row must not strand a keyboard user in it.
        if (target?.closest?.("#ribbon-panel"))
          window.document.querySelector<HTMLElement>('.ribbon [role="tab"][aria-selected="true"]')?.focus();
        toggleRibbon();
      }
      return;
    }
    if (e.key === "F6" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.defaultPrevented && !e.isComposing &&
      !window.document.querySelector('dialog[open], [role="dialog"], [role="alertdialog"]') &&
      moveWorkspaceFocus(window.document, e.shiftKey)) {
      e.preventDefault();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && !e.defaultPrevented && !e.isComposing &&
      e.key.toLowerCase() === "k" && !window.document.querySelector('dialog[open], [role="dialog"], [role="alertdialog"]')) {
      e.preventDefault();
      if (!e.repeat) setPalette(true);
      return;
    }
    if (!e.defaultPrevented && !e.isComposing && !e.altKey && !e.shiftKey && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      if (!e.repeat && expandedWriting.current) setWritingExitBlocked(true);
      else if (!e.repeat && finishCanvasWriting.current?.() !== false) requestSave();
      return;
    }
    if (e.defaultPrevented || e.isComposing || target?.isContentEditable || target?.closest?.('dialog[open], [role="dialog"], [role="alertdialog"], [role="textbox"]') ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "")) return;
    if (e.key === "Delete" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
      const inFrame = target?.ownerDocument != null && target.ownerDocument !== window.document;
      const inEditor = inFrame || target?.closest?.(".canvas-actions, .canvas-input-plane, .pages, .inspector");
      if (inEditor && !e.repeat && !window.document.querySelector('dialog[open], [role="dialog"], [role="alertdialog"]') &&
        !target?.ownerDocument?.getSelection()?.toString()) {
        e.preventDefault();
        nodeDeleteKey.current();
      }
      return;
    }
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === "'" && e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey &&
      !window.document.querySelector('dialog[open], [role="dialog"], [role="alertdialog"]')) {
      e.preventDefault();
      if (!e.repeat) toggleLayoutGuide();
      return;
    }
    if (k === "g" && !e.altKey && canvasGroupingKey.current &&
        (target?.ownerDocument !== window.document || target?.closest(".canvas-input-plane, .canvas-actions")) &&
        !target?.ownerDocument?.getSelection()?.toString() &&
        !window.document.querySelector('dialog[open], [role="dialog"], [role="alertdialog"]')) {
      e.preventDefault();
      if (!e.repeat) canvasGroupingKey.current(e.shiftKey);
      return;
    }
    if (k === "d" && !e.shiftKey && !e.altKey && duplicateRowKey.current &&
        (target?.ownerDocument !== window.document || target?.closest?.(".canvas-input-plane, .canvas-actions, .editor-page-structure"))) {
      e.preventDefault();
      if (!e.repeat && !target?.ownerDocument?.getSelection()?.toString()) duplicateRowKey.current();
      return;
    }
    if (k === "c" && !e.shiftKey || k === "v" && !e.altKey) {
      if ((target?.ownerDocument?.getSelection()?.toString() ?? window.getSelection()?.toString() ?? "") !== "") return;
      if (k === "c" && keys.current.copy) keys.current.copy();
      else if (k === "v" && e.shiftKey && keys.current.pasteAfter) keys.current.pasteAfter();
      else if (k === "v" && !e.shiftKey && keys.current.paste) keys.current.paste();
      else return;
      e.preventDefault();
      return;
    }
    if (k === "z" && !e.shiftKey) keys.current.undo();
    else if (k === "y" || (k === "z" && e.shiftKey)) keys.current.redo();
    else return;
    e.preventDefault();
  }, [toggleRibbon, requestSave, toggleLayoutGuide]);
  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onKey]);

  useRovingButtons(outlineRows, "button.outline-page, button[data-outline-path]", "vertical",
    `${!!doc}:${showPages}:${canvasFocus}`);
  const page = doc?.pages?.find((p) => p.id === pageId) ?? doc?.pages?.[0];
  const shownLanguage = doc && !postView && languagesOn(doc, page).some(({ tag }) => tag === language) ? language : "";
  const activeTemplate = doc && postView ? postTemplate(doc, postView) : undefined;
  const insertionScope = activeTemplate ? `template:${activeTemplate.id}` : page ? `page:${page.id}` : "";

  // An autosave may advance the revision without changing paths. Actual
  // canvas edits and view switches invalidate positional move requests.
  type MoveRevision = { design: Doc; view: string; selection?: string };
  const moveRevision = useRef<MoveRevision>();
  moveRevision.current = doc ? { design: canvasDesign ?? doc, selection: selected, view: `${page?.id ?? ""}/${postView}` } : undefined;
  const structureFilter = elementSearch.pageId === page?.id ? elementSearch.value : "";
  const range = doc && !structureFilter.trim() && blockRange?.end === selected &&
    blockRange.capture.paths.every((path, i) => getNode(doc, path) === blockRange.capture.nodes[i]) ? blockRange : null;
  const frenchGrouping = locale === "fr";
  const selectStructure = async (path: string) => {
    const before = docRef.current, view = moveRevision.current?.view, anchor = range?.anchor ?? selected;
    if (!before || !anchor || structureFilter.trim()) return;
    const token = ++groupingToken.current;
    try {
      const { captureGroupingRange } = await import("./blockGrouping");
      const latest = docRef.current;
      if (groupingToken.current !== token || !latest || moveRevision.current?.view !== view ||
          moveRevision.current?.selection !== selected) return;
      const captured = captureGroupingRange(before, anchor, path), fresh = captureGroupingRange(latest, anchor, path);
      if (!captured || !fresh || captured.nodes.some((node, i) => node !== fresh.nodes[i])) return;
      setBlockRange({ anchor, end: path, capture: fresh });
      setSelectedState(path);
      showProperties();
    } catch (cause) { setMessage(errorMessage(cause)); }
  };
  const changeBlockGroup = async (layout?: "stack" | "row", focusOutline = true) => {
    if (structureFilter.trim() || trayWriting.current || finishCanvasWriting.current?.() === false) return;
    const before = docRef.current, original = before && getNode(before, selected), view = moveRevision.current?.view;
    if (!before || !original) return;
    const token = ++groupingToken.current;
    try {
      const { captureGrouping, groupCaptured, ungroupBlock } = await import("./blockGrouping");
      const latest = docRef.current;
      if (groupingToken.current !== token || !latest || moveRevision.current?.view !== view ||
          moveRevision.current?.selection !== selected || trayWriting.current) return;
      const captured = range?.capture ?? captureGrouping(before, [selected]);
      const result = layout ? captured && groupCaptured(latest, captured, layout) : ungroupBlock(latest, selected, original);
      if (!result) return;
      const previousFocus = document.activeElement;
      edit(result.doc, result.path);
      if (focusOutline) requestAnimationFrame(() => {
        if (document.activeElement === previousFocus || document.activeElement === document.body)
          outlineRows.current?.querySelector<HTMLButtonElement>(`button[data-outline-path="${CSS.escape(result.path)}"]`)?.focus();
      });
    } catch (cause) { setMessage(errorMessage(cause)); }
  };
  canvasGroupingKey.current = !postView && selected.startsWith("page:") && !structureFilter.trim() ?
    unwrap => { void changeBlockGroup(unwrap ? undefined : "stack", false); } : undefined;
  const [gridDataRequest, setGridDataRequest] = useState<{ revision: MoveRevision; node: DNode; path: string; into: "table" | "grid" } | null>(null);
  const openGridDataConversion = useCallback((path: string, into: "table" | "grid") => {
    const revision = moveRevision.current;
    const latest = docRef.current;
    const node = latest && getNode(latest, path);
    if (revision && node) setGridDataRequest({ revision, node, path, into });
  }, []);
  const gridDataStale = !!gridDataRequest && (gridDataRequest.revision.design !== moveRevision.current?.design ||
    gridDataRequest.revision.view !== moveRevision.current.view);
  const [pasteRequest, setPasteRequest] = useState<{ revision: MoveRevision; anchor: string; scope: string; kind: "cells" | "list" } | null>(null);
  const openPaste = useCallback((kind: "cells" | "list") => {
    const revision = moveRevision.current;
    if (revision && insertionScope) setPasteRequest({ revision, anchor: selected, scope: insertionScope, kind });
  }, [insertionScope, selected]);
  const PasteDialog = pasteRequest?.kind === "list" ? ListPasteDialog : SpreadsheetPasteDialog;
  const pasteStale = !!pasteRequest && (pasteRequest.revision.design !== moveRevision.current?.design ||
    pasteRequest.revision.view !== moveRevision.current.view || pasteRequest.scope !== insertionScope ||
    pasteRequest.anchor !== selected);
  const [moveRequest, setMoveRequest] = useState<(MoveRevision & { source: string }) | null>(null);
  const reportBadMove = useCallback(() => setMessage(text("move.invalid")), [text]);
  const applyMove = useCallback((source: string, target: string, position: MovePosition, expected: MoveRevision) => {
    const latest = docRef.current;
    const view = moveRevision.current;
    const result = latest && designRef.current === expected.design && view?.design === expected.design && view.view === expected.view ?
      moveTo(latest, source, target, position) : null;
    if (!result) { reportBadMove(); return false; }
    edit(result.doc, result.path);
    return true;
  }, [edit, reportBadMove]);
  const dragMove = useMemo(() => createDragMove(() => moveRevision.current, applyMove, reportBadMove), [applyMove, reportBadMove]);
  useEffect(() => () => dragMove.end(), [dragMove]);
  function openMove(source: string, shown?: Doc) {
    const revision = moveRevision.current;
    if (revision && (!shown || shown === revision.design) && getNode(revision.design, source)) {
      setMoveRequest({ ...revision, source });
    } else reportBadMove();
  }


  const copySelection = useCallback(() => {
    const n = doc && selected ? getNode(doc, selected) : undefined;
    if (!n) return;
    copyNode(n, undefined, doc?.tokens.colors);
    setClip(readClipboard());
  }, [doc, selected]);
  const pasteClipboard = useCallback((after = false) => {
    const n = readClipboard();
    if (!n || !doc) return;
    const r = after && selected ? insertAfter(doc, selected, n) :
      insertionScope || selected ? insertNear(doc, selected, insertionScope, n) : null;
    if (r) edit(r.doc, r.path);
    else setMessage(text("studio.pasteUnavailable", { kind: spec(n.type)?.label.toLowerCase() ?? n.type }));
  }, [doc, insertionScope, selected, edit, text]);
  const pasteBeside = useCallback(() => pasteClipboard(true), [pasteClipboard]);
  const pasteHere = useCallback(() => pasteClipboard(), [pasteClipboard]);
  keys.current = { ...keys.current, copy: copySelection, paste: pasteHere, pasteAfter: pasteBeside };

  // R23: the library keeps sections for every project.
  const [libraryOpen, setLibraryOpen] = useState(false);
  const saveToLibrary = useCallback(async () => {
    const n = doc && selected ? getNode(doc, selected) : undefined;
    if (!n) return;
    try {
      const { saveLibrarySelection } = await import("./saveLibrarySelection");
      await saveLibrarySelection(props.dir, portableDividerCopy(n,doc?.tokens.colors), text, setMessage);
    } catch (e) {
      setMessage(errorMessage(e));
    }
  }, [doc, selected, props.dir, text]);
  const insertNode = useCallback(
    (n: DNode) => {
      const latest = docRef.current;
      if (!latest || latest !== doc) return false;
      const r = insertionScope || selected ? insertNear(latest, selected, insertionScope, n) : null;
      if (!r) return false;
      edit(r.doc, r.path);
      return true;
    },
    [doc, insertionScope, selected, edit],
  );

  const toggleCanvasView = useCallback((key: "rulers" | "guidesOn" | "gridOn") =>
    setView((previous) => ({ ...previous, [key]: !previous[key] })), []);
  const clearCanvasGuides = useCallback(() => setView((previous) => ({ ...previous, guides: { x: [], y: [] } })), []);
  const toggleCanvasFocus = useCallback(() => setCanvasFocus((focus) => !focus), []);
  const toggleCanvasRTL = useCallback(() => setRtlPreview((on) => !on), []);
  const viewGroups = useMemo<Group[]>(() => [
    { label: "Preview sizes", commands: devices.map(({ label, width, icon }) => ({
      id: width === 1280 ? "view-device-desktop" : width === 820 ? "view-device-tablet" : "view-device-mobile",
      label: text(label), icon, pressed: device === width, run: () => setDevice(width),
    })) },
    { label: "Workspace", commands: [
      { id: "view-focus", label: "Focus canvas", icon: "focus", tip: "studio.focusCanvasTip", pressed: canvasFocus, run: toggleCanvasFocus },
      { id: "view-outline", label: "Page outline", icon: "page", small: true, pressed: !canvasFocus && showPages,
        run: () => { if (canvasFocus) { setCanvasFocus(false); showOutline(); } else if (showPages) setShowPages(false); else showOutline(); } },
      { id: "view-inspector", label: "Inspector", icon: "sidebar", small: true, pressed: !canvasFocus && showInspector,
        run: () => { if (canvasFocus) { setCanvasFocus(false); showProperties(); } else if (showInspector) setShowInspector(false); else showProperties(); } },
      { id: "view-reset-workspace", label: previousPanels ? "Undo workspace reset" : "Reset workspace panels", short: previousPanels ? undefined : "Reset workspace", icon: "sidebar", small: true,
        run: () => {
          const previous = previousPanels;
          const defaults = !narrowWorkspace.current;
          if (!previous && !canvasFocus && showPages === defaults && showInspector === defaults) return;
          setPreviousPanels(previous ? undefined : [canvasFocus, showPages, showInspector]);
          setCanvasFocus(previous?.[0] ?? false);
          setShowPages(previous?.[1] ?? defaults);
          setShowInspector(previous?.[2] ?? defaults);
        } },
    ] },
    { label: "Canvas aids", commands: [
      { id: "view-rulers", label: "Rulers", icon: "width", small: true, tip: "studio.rulersTip", pressed: view.rulers, run: () => toggleCanvasView("rulers") },
      { id: "view-guides", label: "Guides", icon: "columns", small: true, pressed: view.guidesOn, run: () => toggleCanvasView("guidesOn") },
      { id: "view-add-vertical-guide", label: "Add vertical guide", short: "Vertical guide", icon: "columns", small: true,
        disabled: page ? undefined : text("studio.addPageFirst"), run: () => placeGuide.current?.("x") },
      { id: "view-add-horizontal-guide", label: "Add horizontal guide", short: "Horizontal guide", icon: "width", small: true,
        disabled: page ? undefined : text("studio.addPageFirst"), run: () => placeGuide.current?.("y") },
      { id: "view-grid", label: "Grid", icon: "table", small: true, pressed: view.gridOn, run: () => toggleCanvasView("gridOn") },
      { id: "view-layout-columns", label: "Layout columns", icon: "columns", small: true,
        pressed: view.layoutGuideOn, shortcut: "Control+'", run: toggleLayoutGuide },
      { id: "view-layout-margins", label: "Layout margins", icon: "width", small: true, opensDialog: true,
        run: () => setLayoutGuideOpen(true) },
      { id: "view-clear-guides", label: "Clear guides", icon: "trash", small: true,
        disabled: view.guides.x.length || view.guides.y.length ? undefined : text("studio.noGuides"), run: clearCanvasGuides },
      { id: "view-rtl", label: "Right to left", icon: "alignRight", small: true, pressed: rtlPreview, run: toggleCanvasRTL },
    ] },
  ], [canvasFocus, device, page, showPages, showInspector, previousPanels, view, rtlPreview, text, showOutline, showProperties, toggleCanvasView, toggleCanvasFocus, toggleCanvasRTL, clearCanvasGuides, toggleLayoutGuide]);

  const outlineRowsShown = useMemo(() => doc ? outlineItems(doc) : [], [doc]);
  const outlineLanguagesShown = useMemo(() => doc ? outlineLanguages(doc, locale) : [], [doc, locale]);
  const openPageId = page?.id;
  const openOutlineItem = useCallback((item: OutlineItem) => {
    if (isPageItem(item)) {
      setPageId(item.id);
      setPostViewState("");
      setSelected("");
      return;
    }
    if (item.kind === "article") {
      setPostViewState(item.id as PostView);
      setSelected("");
      return;
    }
    // A shared part is designed on a page that shows it.
    const shown = docRef.current && pageShowing(docRef.current, item.id, openPageId);
    if (shown) setPageId(shown);
    setPostViewState("");
    setSelected(`part:${item.id}/0`);
  }, [openPageId, setSelected]);

  const openPage = useCallback((next: { doc: Doc; id: string }) => {
    edit(next.doc, "");
    // Keep a language filter that still shows the new page.
    const added = next.doc.pages?.find((item) => item.id === next.id);
    setPageFilter((filter) => ({ ...noOutlineFilter,
      language: added && filter.language === (alternateLanguage(next.doc, added) || primaryLanguage(next.doc)) ? filter.language : "" }));
    setPageId(next.id);
    setPostViewState("");
  }, [edit]);
  const createPage = useCallback(() => { if (docRef.current) setAddingPage(true); }, []);

  const [listStyleRequest, setListStyleRequest] = useState<{ path: string; original: DNode; selected: string } | null>(null);
  const openListStyles = useCallback((path: string) => {
    if (trayWriting.current || finishCanvasWriting.current?.() === false) return;
    const latest = docRef.current;
    const original = latest && getNode(latest, path);
    if (original?.type === "list") setListStyleRequest({ path, original, selected });
  }, [selected]);

  const tabs = useMemo(() => {
    if (!doc) return [];
    return studioTabs({
      latestDoc: () => docRef.current,
      doc,
      homeCapabilities: home,
      projectKind: ws?.manifest.kind,
      page,
      selected,
      select: (path) => {
        if (path) { setCanvasFocus(false); showProperties(); }
        setSelected(path);
      },
      activateTab: setTab,
      viewGroups,
      showPanel: (panel, focusId, target) => setTool({ panel, focusId, ...target }),
      addColumnAt,
      addRowAt,
      openColumnDistribution,
      openContainers: (columnsOnly, anchor) => setTool({ panel: "containers", columnsOnly, anchor }),
      openShapes: page || selected ? () => setTool({ panel: "shapes" }) : undefined,
      openImageSource: (anchor, fallback, type) => setImageInsert({ anchor, fallback, type }),
      tools,
      designs: designsLocked ? prefs.showPaid ? "locked" : "hidden" : undefined,
      openHeroPatterns: page && !postView ? () => setTool({ panel: "hero-patterns", pageId: page.id }) : undefined,
      openDividerGallery: page && !postView ? () => {
        const latest = docRef.current;
        const at = parsePath(selected);
        const anchor = at?.scope === "page" && at.id === page.id ? selected : "";
        const current = latest && anchor ? getNode(latest, anchor) : undefined;
        const dividerOriginal = current && (current.type === "separator" || current.type === "spacer") ? current : undefined;
        setTool({ panel: "divider-gallery", pageId: page.id, anchor, dividerOriginal });
      } : undefined,
      openSectionLibrary: page && !postView ? () => setTool({ panel: "section-library", pageId: page.id }) : undefined,
      openSectionArrangement: page && !postView && sectionSelection(doc, selected) ? () => {
        const latest = docRef.current;
        const section = latest && sectionSelection(latest, selected);
        if (section) setTool({ panel: "section-library", pageId: page.id, section });
      } : undefined,
      openTemplateGallery: () => setTool({ panel: "template-gallery", pageId: !postView ? page?.id : undefined }),
      edit,
      addPage: createPage,
      duplicatePage: async () => {
        const { duplicatePage } = await import("./pageCopies");
        const latest = docRef.current, source = latest?.pages?.find((item) => item.id === page?.id);
        const copy = latest && source && duplicatePage(latest, source.id, text("studio.pageCopyName", { name: source.title }));
        if (copy) openPage(copy);
      },
      deletePage: async () => {
        if (!page || page.home) return;
        const protectedByTray = (latest: Doc) => {
          const entries = latest.editorTray ?? [];
          if (entries.some(entry => entry.pageId === page.id)) {
            setMessage(text("sections.trayPageOwned"));
            return true;
          }
          const linksPage = (node: DNode): boolean => node.props?.page === page.id ||
            node.props?.privacyPage === page.id || (node.children ?? []).some(linksPage);
          const linked = entries.find(entry => linksPage(entry.body));
          if (!linked) return false;
          const name = latest.pages?.find(owner => owner.id === linked.pageId)?.title ?? linked.pageId;
          setMessage(text("sections.trayPageLinked", { name }));
          return true;
        };
        if (!docRef.current || protectedByTray(docRef.current)) return;
        if (
          getPrefs().confirmDelete &&
          !(await askConfirm(text("studio.deletePageAsk", { name: page.title }), {
            ok: text("studio.deletePage"),
            danger: true,
          }))
        )
          return;
        const latest = docRef.current;
        if (!latest || trayWriting.current || protectedByTray(latest)) return;
        const next = removePage(latest, page.id);
        if (next === latest) return;
        edit(next, "");
        setPageId(next.pages?.find((p) => p.home)?.id ?? "");
      },
      insertElement: (type, overrides) => {
        if (type === "image" || type === "site-logo") {
          if (insertionScope || selected) setImageInsert({ anchor: selected, fallback: insertionScope, type });
          return;
        }
        const node = spec(type)!.make(doc);
        if (overrides) node.props = { ...node.props, ...overrides };
        const insertFresh = (source: Doc, newNode: DNode) => {
          const r = insertionScope || selected ? insertNear(source, selected, insertionScope, newNode) : null;
          if (!r) return;
          edit(r.doc, r.path);
          setShowInspector(true);
          updateInspectorView({ tab: overrides?.style === "wave" ? "appearance" : spec(type)?.container && type !== "details" && type !== "tabs" && type !== "slideshow" && type !== "choice" && type !== "form" ? "layout" : "content" });
        };
        if (type !== "list" || !doc.listStyleDefaults?.[node.props?.ordered === "true" ? "numbers" : "bullets"]) {
          insertFresh(doc, node);
          return;
        }
        const revision = moveRevision.current;
        void import("./newListDefaults").then(({ withNewListDefault }) => {
          const latest = docRef.current, now = moveRevision.current;
          if (!latest || !now || now.selection !== selected || now.view !== revision?.view ||
              (selected && !sameNode(getNode(latest, selected), getNode(doc, selected)))) return;
          insertFresh(latest, withNewListDefault(latest, node));
        }).catch(cause => setMessage(errorMessage(cause)));
      },
      openGridDataConversion,
      openPaste: insertionScope ? openPaste : undefined,
      openListStyles,
      clipboard: clip,
      copy: copySelection,
      paste: pasteHere,
      pasteAfter: pasteBeside,
      saveToLibrary,
      openLibrary: () => setLibraryOpen(true),
      postView,
      setPostView: (v) => {
        setPostViewState(v);
        setSelected("");
      },
    });
  }, [doc, home, ws?.manifest.kind, page, selected, edit, setSelected, clip, copySelection, pasteHere, pasteBeside, saveToLibrary, postView, insertionScope, text, viewGroups, showProperties, createPage, openPage, addColumnAt, addRowAt, openColumnDistribution, openPaste, openGridDataConversion, openListStyles, designsLocked, prefs.showPaid, tools]);

  // The Structure panel follows the selection into the header and footer the
  // open page shows.
  const shownRefs = partRefs((doc && (postView ? postTemplate(doc, postView) : templateFor(doc, page)))?.nodes);
  const regions = doc?.parts?.filter((part) => (part.area === "header" || part.area === "footer") && part.nodes?.length &&
    (shownRefs.includes(part.id) || selected.startsWith(`part:${part.id}/`))) ?? [];
  const shownPart = regions.find((part) => selected.startsWith(`part:${part.id}/`));
  const shownNodes = shownPart ? shownPart.nodes : page?.nodes;

  const contextCommands = useMemo(() => {
    const format = tabs.find((t) => t.id === "format")?.groups.flatMap((group) => group.commands) ?? [];
    return ["copy", "paste", "paste-after", "paste-look", "duplicate", "select-parent", "move-up", "move-down", "library-save"]
      .flatMap((id) => format.find((command) => command.id === id) ?? []);
  }, [tabs]);

  if (loadError)
    return (
      <div className="studio-error">
        <BackButton onBack={props.onBack} />
        <p className="banner error">{loadError}</p>
      </div>
    );
  if (!ws) return <p className="muted studio-error">{text("project.loading")}</p>;
  if (!doc) return (
    <Suspense fallback={<p className="muted studio-error" role="status">{text("project.loading")}</p>}>
      <PluginStudio ws={ws} onBack={props.onBack} />
    </Suspense>
  );

  const selectedIssues = selected ? issuesAt(issues, selected) : [];
  const issuePaths = issues.map((i) => i.path);
  const containerTarget = tool?.panel === "containers" ? containerPlacement(doc, tool.anchor ?? selected, insertionScope, !!tool.anchor) : null;
  const ownPanels = projectPanels(extraPanels, ws);
  const projectOffers = ownPanels.length ? ownPanels.map((panel) => ({ label: panel.name[locale] ?? panel.name.en, run: () => setProjectPanel(panel) }))
    : extrasKnown && prefs.showPaid ? [{ label: text("file.sell"), locked: true, run: () => setPaid({ thing: { name: text("file.sell"), product: sellingProduct }, anchor: lastUsed.current }) }] : [];
  const activeTab = tabs.some((t) => t.id === tab && !(t.contextRelevant === false && t.empty)) ? tab : "general";

  const addNode = (scope: string, type: string) => {
    if (type === "image" || type === "site-logo") {
      setImageInsert({ anchor: "", fallback: scope, type });
      return;
    }
    const r = insertNear(doc, "", scope, spec(type)!.make(doc));
    if (r) edit(r.doc, r.path);
  };

  const saveSlot = <SaveSlot status={status} onReview={openConflict} show={!tool} />;
  const browserDraftButton = status === "saved" && browserDrafts.length > 0 && (
    <button type="button" className="link" onClick={() => setBrowserDraftsOpen(true)}>
      {text("studio.reviewBrowserDrafts")}
    </button>
  );

  // Keep editing actions stable across save states. The bar reserves a separate
  // area for document identity and recovery, on the desktop and on the web.
  const shortcuts = (
    <>
      <button
        className="icon-button"
        onClick={undo}
        disabled={!past.length}
        title={text("studio.undoTip")}
        aria-label={text("studio.undo")}
      >
        <Icon name="undo" size={18} />
      </button>
      <button
        className="icon-button"
        onClick={redo}
        disabled={!future.length}
        title={text("studio.redoTip")}
        aria-label={text("studio.redo")}
      >
        <Icon name="redo" size={18} />
      </button>
      {home?.live && <LiveQuick live={live} cms={home.name} />}
    </>
  );

  const insertImage = (src: string, alt: string, kind: "image" | "video" = "image") => {
    const node = kind === "video" ? { type: "video", props: { src } } : { type: "image", props: { src, alt } };
    const r = insertionScope || selected ? insertNear(doc, selected, insertionScope, node) : null;
    if (r) {
      edit(r.doc, r.path);
      setShowInspector(true);
      updateInspectorView({ tab: "content" });
      setTool(null);
    }
  };

  const imageText = imageTextSelection(doc, selected);
  const imageTextPath = imageText ? parsePath(imageText.path) : undefined;
  const imageTextProps = imageText ? getNode(doc, imageText.path)?.props ?? undefined : undefined;
  const imageRun = imageText ? imageTextRun(doc, imageText.path) : undefined;
  const imageContinuation = imageText ? imageTextContinuation(doc, imageText.path) : undefined;
  const updateImageText = (key: string, value: string) => {
    const latest = docRef.current;
    if (!latest || !imageText) return;
    const node = getNode(latest, imageText.path);
    if (node?.props?.imageTextLayout && node.props[key] !== value) edit(setProp(latest, imageText.path, key, value), selected);
  };

  return (
    <AssetsContext.Provider value={assets}><PaidTools.Provider value={tools}>
      <div className="studio">
        {browser !== null && (
          <Suspense fallback={<div className="studio-project-loading" aria-hidden="true" />}>
            <DesktopProjectHeader name={ws.manifest.name}
              onBack={props.onBack} shortcuts={shortcuts} status={saveSlot} drafts={browserDraftButton}
              onSaveRecovered={status === "recovered" && !tool ? requestSave : undefined} />
          </Suspense>
        )}
        <Ribbon
          tabs={tabs}
          active={activeTab}
          collapsed={prefs.ribbonCollapsed}
          onToggleCollapsed={toggleRibbon}
          fileOpen={fileOpen}
          onFile={() => {
            setFilePane("recent");
            setFileOpen((o) => !o);
          }}
          onHelp={() => {
            setFilePane("help");
            setFileOpen(true);
          }}
          onActivate={(id) => {
            setTab(id);
            setFileOpen(false);
          }}
          palette={palette}
          onPalette={setPalette}
          fileMenu={
            <FileMenu
              key={filePane}
              initialPane={filePane}
              ws={ws}
              pages={doc.pages?.length ?? 0}
              revision={doc.revision}
              saved={status === "saved"}
              live={home?.live ? live : null}
              onClose={() => setFileOpen(false)}
              onSave={requestSave}
              onExport={() => setExporting(true)}
              onFind={() => setPalette(true)}
              onPrefs={() => setPrefsOpen(true)}
              onBack={props.onBack}
              onNew={() => props.onNavigate("new")}
              onOpen={() => props.onNavigate("open")}
              onOpenRecent={(dir) => props.onNavigate({ dir })}
              onRestored={load}
              onReadDraft={openRecoveredVersion}
              offers={projectOffers}
            />
          }
        />
        {(liveError || live.preparation) && <Suspense fallback={null}>
          <LiveStatusDialogs live={live} problem={liveError} onDismiss={() => setLiveError(null)} />
        </Suspense>}
        {savingBeforeLeave && <p className="banner strip" role="status">{text("studio.savingBeforeLeave")}</p>}
        {!textDraft && closeNotice && <p className="banner warn strip" role="status">{closeNotice}</p>}
        {browser === false && <Suspense fallback={null}>
          <WriterRecoveryNotice key={projectID} project={projectID} status={status} latest={() => docRef.current}
            legacy={interrupted?.dir === props.dir ? {same: interrupted.record.revision === doc.revision,
              busy: status !== "saved" || reviewingInterrupted, review: reviewInterrupted, dismiss: dismissInterrupted} : undefined}
            adopt={(candidate,basis) => {
              if (statusRef.current !== "saved" || docRef.current !== basis || candidate.revision !== basis.revision) return false;
              recoveredOriginal.current = candidate;
              showRecovered(candidate,basis);
              holdDraft(false);
              return true;
            }} save={requestSave} />
        </Suspense>}
        {message && (
          <p className="banner warn strip" role="status">
            {message}
          </p>
        )}
        {!tool && status === "invalid" && issues.length > 0 && (
          <div className="banner error strip" role="alert">
            {text(issues.length === 1 ? "studio.oneIssue" : "studio.manyIssues", { count: number.format(issues.length) })}{" "}
            {issues.slice(0, 3).map((i) => (
              <button key={i.path + i.message} className="link" onClick={() => setSelected(i.path)}>
                {i.message}
              </button>
            ))}
          </div>
        )}

        <div
          className="workspace"
          style={{ gridTemplateColumns: canvasFocus ? "minmax(0, 1fr)" : `${showPages ? "var(--workspace-outline, 230px)" : "26px"} minmax(0, 1fr) ${showInspector ? "var(--workspace-inspector, 300px)" : "26px"}` }}
        >
          {!canvasFocus && !showPages && (
            <aside className="rail" aria-label={text("studio.outlineFolded")}>
              <button
                className="rail-toggle"
                data-command="unfold-pages"
                title={text("studio.unfoldOutline")}
                onClick={showOutline}
              >
                <Icon name="forward" size={14} />
              </button>
              <span className="rail-label">{text("studio.outline")}</span>
            </aside>
          )}
          <aside id="studio-outline" className="pages" ref={outlineRows} aria-label={text("studio.outlineLabel")} hidden={canvasFocus || !showPages}>
            {!canvasFocus && showPages && <Suspense fallback={null}><InspectorResizer side="outline" /></Suspense>}
            <div className="panel-head">
              <h2>{text("studio.outline")}</h2>
              <button
                className="rail-toggle"
                data-command="fold-pages"
                title={text("studio.foldOutline")}
                onClick={() => setShowPages(false)}
              >
                <Icon name="back" size={14} />
              </button>
            </div>
            <PageOutline
              items={outlineRowsShown}
              languages={outlineLanguagesShown}
              activeKey={openItemKey(doc, page?.id, postView)}
              filter={pageFilter}
              onFilter={setPageFilter}
              onOpen={openOutlineItem}
              onAdd={createPage}
            />
            {page && !postView && !canvasFocus && showPages && <Suspense fallback={null}><OutlineSplitter /></Suspense>}
            {page && !postView && (
              <section id="studio-outline-structure-panel" className="editor-page-structure" key={page.id} aria-labelledby="outline-structure-heading"
                onPointerOver={(event) => pointAtElement((event.target as Element).closest(".outline-node-line"))} onPointerLeave={() => pointAtElement()}
                onKeyDown={event => {
                  const row = (event.target as HTMLElement).closest("button[data-outline-path]");
                  if (event.defaultPrevented || event.nativeEvent.isComposing || event.altKey || !(event.ctrlKey || event.metaKey) ||
                      event.key.toLowerCase() !== "g" || !row || shownPart || structureFilter.trim()) return;
                  event.preventDefault();
                  if (!event.repeat) void changeBlockGroup(event.shiftKey ? undefined : "stack");
                }}>
                <h3 id="outline-structure-heading">{text("studio.outlineStructure", { name: shownPart?.name ?? page.title })}</h3>
                {!canvasFocus && showPages && <Suspense fallback={null}>
                  <OutlineHelp />
                  {!!shownNodes?.length && <OutlineSpread open={outlineSpread.open}
                    onChange={() => setOutlineSpread(({ open, count }) => ({ open: !open, count: count + 1 }))} />}
                </Suspense>}
                {regions.length > 0 && <div className="outline-regions" role="group" aria-labelledby="outline-structure-heading">
                  <button type="button" aria-pressed={!shownPart} onClick={() => setSelected("")}>{caption("Page")}</button>
                  {regions.map((part) => <button key={part.id} type="button" aria-pressed={shownPart?.id === part.id}
                    onClick={() => setSelected(`part:${part.id}/0`)}>{part.name}</button>)}
                </div>}
                {shownNodes?.length && <OutlineSearch label={text("studio.outlineFindElement")}
                  value={structureFilter}
                  onChange={(value) => { clearBlockRange(); setElementSearch({ pageId: page.id, value }); }} />}
                {range && <div className="outline-group-actions" role="group"
                  aria-label={frenchGrouping ? "Grouper les blocs sélectionnés" : "Group selected blocks"}>
                  <span className="small muted" role="status">{number.format(range.capture.paths.length)} {range.capture.paths.length === 1
                    ? (frenchGrouping ? "bloc sélectionné" : "block selected") : (frenchGrouping ? "blocs sélectionnés" : "blocks selected")}</span>
                  <button className="outline-chip-button" type="button" onClick={() => void changeBlockGroup("stack")}>
                    {frenchGrouping ? "Grouper verticalement" : "Group vertically"}
                  </button>
                  <button className="outline-chip-button" type="button" onClick={() => void changeBlockGroup("row")}>
                    {frenchGrouping ? "Grouper horizontalement" : "Group horizontally"}
                  </button>
                </div>}
                <div className="outline-scroll">
                {shownNodes?.length ? (
                  <Suspense fallback={null}><NodeOutline
                    filter={structureFilter}
                    nodes={shownNodes}
                    scope={shownPart ? `part:${shownPart.id}` : `page:${page.id}`}
                    selected={selected}
                    range={range ? new Set(range.capture.paths) : undefined}
                    grouping={!range && !shownPart ? { doc, onUngroup: () => void changeBlockGroup() } : undefined}
                    onSelect={setSelected}
                    onExtend={shownPart ? setSelected : selectStructure}
                    onMove={openMove}
                    onNudge={(path, item, delta) => {
                      const current = docRef.current;
                      const result = current && !trayWriting.current && nudgeListItem(current, path, item, delta);
                      if (!result) return;
                      edit(result.doc, result.path);
                      return result.path;
                    }}
                    dragMove={dragMove}
                    spread={outlineSpread}
                  /></Suspense>
                ) : <p className="muted small">{text("studio.outlineNoBlocks")}</p>}
                </div>
              </section>
            )}
          </aside>

          <main className="stage">
            <h1 className="studio-screen-title">{text("studio.editorHeading", { name: ws.manifest.name })}</h1>
            {page && postView && (
              <div className="post-view-bar" role="status">
                {text("studio.postTemplate", { name: postTemplate(doc, postView)?.name ?? postView })}
                <button className="link" onClick={() => setPostViewState("")}>
                  {text("studio.backToPage", { name: page.title })}
                </button>
              </div>
            )}
            {page && !postView && doc.site?.locales?.length ? <Suspense fallback={null}>
              <LanguageBar doc={doc} page={page} language={shownLanguage} selected={selected}
                onLanguage={(tag) => { if (finishCanvasWriting.current?.() !== false) setLanguage(tag); }}
                onOpen={(next) => { if (finishCanvasWriting.current?.() !== false) { setPageId(next.id); setSelected(""); } }}
                onWord={(word) => word.path ? setSelected(word.path) : setTool({ panel: "page-settings" })}
                onChange={(change) => { const latest = docRef.current; if (latest) edit(change(latest)); }}
                onAdd={() => setTool({ panel: "site", focusId: "content-language-tag" })} />
            </Suspense> : null}
            {page ? (
              <Suspense fallback={<p className="muted canvas-empty" role="status">{text("project.loading")}</p>}>
              <Canvas
                key={ws.manifest.id}
                projectID={ws.manifest.id}
                design={canvasDesign ?? doc}
                pageId={page.id}
                view={postView}
                language={shownLanguage}
                selected={selected}
                issuePaths={issuePaths}
                width={device}
                zoom={zoom}
                onScale={setScale}
                placeGuide={placeGuide}
                onSelect={setSelected}
                onCommitText={applyCopy}
                onSave={requestSave}
                onListLevel={(path, direction) => {
                  const current = docRef.current;
                  const result = current && changeListLevel(current, path, direction);
                  if (!result) return;
                  edit(result.doc, result.path);
                  return result.path;
                }}
                onOpenWriting={shownLanguage ? undefined : openExpandedWriter}
                textCommand={canvasText}
                finishWriting={finishCanvasWriting}
                onMeasure={onMeasure}
                onAddChild={edit}
                onAddAt={(anchor, insertAt) => setTool(insertAt ? { panel: "section-library", pageId: page?.id, insertAt } : { panel: "containers", anchor })}
                onAddColumn={addColumnAt}
                onAddRow={addRowAt}
                onResizeColumns={resizeColumns}
                onBoxResizeStart={device => updateInspectorView({ tab: "layout", device, folds: { Dimensions: true } })}
                onBoxResizePreview={(path, values) => setBoxPreview(values ? { path, values } : undefined)}
                onBoxResize={edit}
                applyGridSpan={edit} latestDesign={() => docRef.current}
                contextCommands={contextCommands}
                onDeleteAt={deleteNode}
                onMoveAt={openMove}
                actionSlot={actionSlot}
                dragMove={dragMove}
                onKeyDown={onKey}
                rulers={view.rulers}
                showGuides={view.guidesOn}
                showGrid={view.gridOn}
                layoutGuideMargins={view.layoutGuideOn ? view.layoutGuideMargins : undefined}
                gridGapAxis={showInspector && !canvasFocus && inspectorView.tab === "layout" && gridGapGuide?.path === selected ? gridGapGuide.axis : undefined}
                guides={view.guides}
                onGuides={(guides) => setView((v) => ({ ...v, guides, guidesOn: true }))}
                rtl={rtlPreview}
              />
              </Suspense>
            ) : (
              <p className="muted canvas-empty">{text("studio.addPageFirst")}</p>
            )}
            {imageText && (
              <Suspense fallback={null}>
              <ImageTextLayout key={imageText.path} mode={imageText.mode} share={imageText.share}
                behind={imageTextProps} onBehind={updateImageText}
                alternate={imageRun ? { ...imageRun, apply: () => {
                  const latest = docRef.current;
                  if (!latest) return;
                  const next = alternateImageTextRun(latest, selected);
                  if (next !== latest) edit(next, selected);
                } } : undefined}
                continuation={imageContinuation ? { ...imageContinuation, toggle: () => {
                  const latest = docRef.current;
                  if (!latest) return;
                  const current = imageTextContinuation(latest, selected);
                  if (!current) return;
                  const token = current.enabled ? null
                    : Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
                  const next = setImageTextContinuation(latest, selected, token);
                  if (next !== latest) edit(next, selected);
                } } : undefined}
                outerEdge={imageTextPath?.scope === "page" && imageTextPath.indexes.length === 1 ? {
                  fullWidth: imageTextProps?.containerWidth === "full",
                  enabled: imageTextProps?.imageTextBleed === "true",
                  onFullWidth: () => updateImageText("containerWidth", "full"),
                  onToggle: (value) => updateImageText("imageTextBleed", value ? "true" : ""),
                } : undefined}
                onMode={(mode) => updateImageText("imageTextLayout", mode)}
                onShare={(share) => { if (share !== imageText.share) updateImageText("imageTextShare", String(share)); }} />
              </Suspense>
            )}
            <div className="device-tabs" role="group" aria-label={text("studio.canvasWidth")}>
              <div className="canvas-devices">
                {devices.map((d) => (
                  <button key={d.label} type="button" aria-pressed={device === d.width} onClick={() => setDevice(d.width)}
                    title={text("studio.fitWidth", { width: number.format(d.width) })}>
                    <Icon name={d.icon} size={15} /> <span>{text(d.label)}</span>
                  </button>
                ))}
              </div>
              <div className="canvas-action-dock" ref={setActionSlot} />
              <div className="canvas-view-tools">
                <button type="button" className="view-toggle" aria-pressed={view.rulers} data-command="toggle-rulers"
                  onClick={() => toggleCanvasView("rulers")} title={text("studio.rulersTip")}>
                  <Icon name="width" size={15} /> <span>{text("prefs.rulers")}</span>
                </button>
                <button type="button" className="view-toggle" aria-pressed={view.guidesOn} data-command="toggle-guides"
                  onClick={() => toggleCanvasView("guidesOn")} title={text("studio.guidesTip")}>
                  <Icon name="columns" size={15} /> <span>{text("prefs.guides")}</span>
                  {!!(view.guides.x.length + view.guides.y.length) &&
                    <small>{` (${number.format(view.guides.x.length + view.guides.y.length)})`}</small>}
                </button>
                <button type="button" className="view-toggle" aria-pressed={view.gridOn} data-command="toggle-grid"
                  onClick={() => toggleCanvasView("gridOn")} title={text("studio.gridTip")}>
                  <Icon name="table" size={15} /> <span>{text("studio.grid")}</span>
                </button>
                <button type="button" className="view-toggle" aria-pressed={canvasFocus}
                  onClick={toggleCanvasFocus} title={text("studio.focusCanvasTip")}>
                  <Icon name="focus" size={15} /> <span>{text("studio.focusCanvas")}</span>
                </button>
                <Suspense fallback={null}>
                  <CanvasWidthControl width={device} disabled={!page} onChange={setDevice} />
                </Suspense>
                <div className="canvas-zoom" role="group" aria-label={text("studio.zoom")}>
                  <button type="button" aria-label={text("studio.zoomOut")} title={text("studio.zoomOut")}
                    disabled={!page || (zoom ?? Math.round(scale * 100)) <= zoomLevels[0]} onClick={() => stepZoom(-1)}><Icon name="minus" size={13} /></button>
                  <select aria-label={text("studio.zoomLevel")} title={text("studio.zoomLevel")} value={zoom ?? "fit"} disabled={!page}
                    onChange={(event) => setZoom(event.target.value === "fit" ? null : Number(event.target.value))}>
                    <option value="fit">{text("studio.zoomFit", { level: number.format(Math.round(scale * 100)) })}</option>
                    {zoomLevels.map((level) => <option key={level} value={level}>{number.format(level)}%</option>)}
                  </select>
                  <button type="button" aria-label={text("studio.zoomIn")} title={text("studio.zoomIn")}
                    disabled={!page || (zoom ?? Math.round(scale * 100)) >= zoomLevels[zoomLevels.length - 1]} onClick={() => stepZoom(1)}><Icon name="new" size={13} /></button>
                </div>
              </div>
            </div>
          </main>

          {!canvasFocus && !showInspector && (
            <aside className="rail" aria-label={text("studio.inspectorFolded")}>
              <button
                className="rail-toggle"
                data-command="unfold-inspector"
                title={text("studio.unfoldInspector")}
                onClick={showProperties}
              >
                <Icon name="back" size={14} />
              </button>
              <span className="rail-label">{text("studio.inspector")}</span>
            </aside>
          )}
          <aside id="studio-inspector" className="inspector" aria-label={text("studio.inspector")} hidden={canvasFocus || !showInspector}>
            {!canvasFocus && showInspector && <Suspense fallback={null}><InspectorResizer /></Suspense>}
            <div className="panel-head">
              <h2>{text("studio.inspector")}</h2>
              {ready.boxStyles && selected && getNode(doc, selected) && <Suspense fallback={null}>
                <FindSetting query={inspectorView.find ?? ""} changedOnly={!!inspectorView.changedOnly} onFind={updateInspectorView} />
              </Suspense>}
              <div className="inspector-panel-actions">
                {toolState !== "hidden" && page && selected && getNode(canvasDesign ?? doc, selected) && (
                  <button type="button" className="rail-toggle" data-command="view-element-source"
                    title={toolState === "locked" ? `${text("source.open")} · ${text("ribbon.paid")}` : text("source.open")} aria-label={text("source.open")}
                    onClick={() => toolState === "locked" ? tools.show("element-code") : setSource({ design: canvasDesign ?? doc, pageId: page.id, view: postView, path: selected })}>
                    <Icon name="code" size={16} />
                  </button>
                )}
                {selected && getNode(doc, selected) && (
                  <button type="button" className="rail-toggle" title={text("inspector.clearSelection")} aria-label={text("inspector.clearSelection")}
                    onClick={() => { setSelected(""); if (["format", "editor", "table-design", "table"].includes(tab)) setTab("general"); }}><Icon name="deselect" size={16} /></button>
                )}
                <button
                  className="rail-toggle"
                  data-command="fold-inspector"
                  title={text("studio.foldInspector")}
                  onClick={() => setShowInspector(false)}
                >
                  <Icon name="forward" size={14} />
                </button>
              </div>
            </div>
            {selected && getNode(doc, selected) ? (
              <Suspense fallback={<p className="muted" role="status">{text("project.loading")}</p>}>
              <NodeInspector
                key={selected}
                projectDir={props.dir}
                doc={doc}
                path={selected}
                language={shownLanguage}
                onCanvasText={() => canvasText.current?.(selected)}
                onSelect={setSelected}
                onWritingChange={(text, rich) => applyText(selected, { text, rich })}
                latestDoc={() => docRef.current}
                onExpandText={() => openExpandedWriter(selected)}
                issues={selectedIssues}
                onInsertImage={(fallback, index, type) => setImageInsert({ fallback, anchor: "", exact: true, index, type })}
                rendered={rendered?.path === selected ? rendered : undefined}
                stylePreview={boxPreview?.path === selected ? boxPreview.values : undefined}
                previewDevice={previewStyleDevice(device)}
                view={inspectorView}
                onView={updateInspectorView}
                onDeleteColumn={deleteNode}
                onGridDataConversion={path => openGridDataConversion(path, "table")}
                onGridGapGuide={showInspector && !canvasFocus && inspectorView.tab === "layout" ? setGridGapGuide : undefined}
                onChange={edit}
              />
              </Suspense>
            ) : (
              <div className="inspector-empty">
                {page && <h3>{page.title}</h3>}
                <p className="muted small">{text("inspector.pageSummary")}</p>
                {page && (
                  <button type="button" onClick={() => setTool({ panel: "page-settings" })}>{text("tool.pageSettings")}</button>
                )}
                <button type="button" onClick={() => setTool({ panel: "site", focusId: "site-title" })}>{text("websiteSettings.title")}</button>
              </div>
            )}
          </aside>
        </div>

        {textDraft && <Suspense fallback={
          <ToolDialog title={text("writing.title")} icon="bold" size="compact"
            onClose={closeExpandedWriter} focusId="expanded-writer-loading-cancel"
            actions={<button id="expanded-writer-loading-cancel" type="button" onClick={closeExpandedWriter}>{text("common.cancel")}</button>}>
            <p className="muted" role="status">{text("project.loading")}</p>
          </ToolDialog>
        }>
          <ExpandedTextWriter key={textDraft.path}
          journalScope={[projectID, textDraft]}
          value={{ text: textDraft.node.props?.text ?? "", rich: textDraft.node.props?.rich ?? "" }}
          required={["heading", "list-item", "quote"].includes(textDraft.node.type)}
          {...wordTokens(textDraft.base)}
          heading={textDraft.node.type === "heading"}
          face={textFace(textDraft.base, textDraft.node.type)}
          closeBlocked={writingExitBlocked}
          closeNotice={closeNotice}
          onDraftChange={(value, write) => {
            lastAuthoredAt.current = performance.now();
            if (value.text === (textDraft.node.props?.text ?? "") && value.rich === (textDraft.node.props?.rich ?? "")) {
              expandedWriting.current = undefined;
              setWritingExitBlocked(false);
            } else {
              expandedWriting.current = { ...textDraft, write };
            }
          }}
          onClose={closeExpandedWriter}
          onApply={write => {
            const current = docRef.current;
            const next = current && sameNode(getNode(current, textDraft.path), textDraft.node) && write(current, textDraft.path);
            if (!next) {
              setCloseNotice(text("canvas.selectionChanged"));
              return false;
            }
            if (expandedWriting.current) edit(next);
            closeExpandedWriter();
            return true;
          }} />
        </Suspense>}
        {columnDistribution && (
          <Suspense fallback={<p role="status">{text("project.loading")}</p>}>
            <ColumnDistributionDialog request={columnDistribution} current={doc} latest={() => docRef.current}
              onCancel={() => setColumnDistribution(null)} onCommit={(next, path) => {
                setColumnDistribution(null);
                edit(next, path);
              }} />
          </Suspense>
        )}
        {columnRemoval && (
          <Suspense fallback={<p role="status">{text("project.loading")}</p>}>
            <ColumnRemovalDialog plan={columnRemoval} stale={getNode(doc, columnRemoval.path) !== columnRemoval.row}
              onCancel={() => setColumnRemoval(null)} onRemove={async (choice) => {
                const { applyColumnRemoval } = await import("./columnRemoval");
                const current = docRef.current;
                const applied = current && applyColumnRemoval(current, columnRemoval, choice);
                if (!applied) { setMessage(text("canvas.selectionChanged")); return; }
                setColumnRemoval(null);
                edit(applied.doc, applied.path);
              }} />
          </Suspense>
        )}
        {moveRequest && (
          <Suspense fallback={<p role="status">{text("project.loading")}</p>}>
          <MoveDialog design={moveRequest.design} source={moveRequest.source}
            stale={moveRevision.current?.design !== moveRequest.design || moveRevision.current?.view !== moveRequest.view}
            onClose={() => setMoveRequest(null)} onMove={({ path, position }) => {
              if (applyMove(moveRequest.source, path, position, moveRequest)) setMoveRequest(null);
            }} />
          </Suspense>
        )}

        {imageInsert && (
          <Suspense fallback={<p role="status">{text("project.loading")}</p>}>
          <ImageSourceDialog onClose={() => setImageInsert(null)} onInsert={(src) => {
            const current = docRef.current;
            const node = { type: imageInsert.type ?? "image", props: { src } };
            const added = current && (imageInsert.exact ? insert(current, imageInsert.fallback, node, imageInsert.index) :
              insertNear(current, imageInsert.anchor, imageInsert.fallback, node));
            if (!added) return false;
            edit(added.doc, added.path);
            setCanvasFocus(false);
            showProperties();
            updateInspectorView({ tab: "content" });
            setImageInsert(null);
            return true;
          }} />
          </Suspense>
        )}

        {source && (
          <Suspense fallback={<p role="status">{text("project.loading")}</p>}>
          <ElementSource projectId={ws.manifest.id} {...source} onClose={() => setSource(null)}
            onEditCode={ready.siteSettings ? (focusId) => { setSource(null); setTool({ panel: "site", focusId }); } : undefined} />
          </Suspense>
        )}

        {paid && <Suspense fallback={null}><PaidTip {...paid} onSeePlans={seePlans} onClose={() => setPaid(null)} /></Suspense>}
        {projectPanel && <Suspense fallback={null}><ProjectPanel panel={projectPanel} ws={ws} onClose={() => setProjectPanel(null)} /></Suspense>}
        {plansOpen && <Suspense fallback={null}><PlansInStudio onClose={closePlans} /></Suspense>}
        {tool && (
          <Suspense fallback={<p role="status">{text("project.loading")}</p>}>
          <ToolDialog
            // Preserve the native modal and its original opener through the library handoff.
            key={tool.sectionFlow ? "section-library" : tool.panel}
            refocusClose={tool.sectionFlow}
            stable={tool.panel === "page-settings" || tool.panel === "site" || tool.panel.startsWith("el-") || tool.panel === "menu"}
            size={["containers", "hero-patterns", "template-gallery", "section-library", "divider-gallery", "structure", "assets", "menu"].includes(tool.panel) ? "gallery" :
              tool.panel === "page-settings" || tool.panel === "site" || tool.panel.startsWith("el-") ? "settings" :
              ["widths", "page-colors", "page-background", "tagline"].includes(tool.panel) ? "compact" : "standard"}
            icon={panelIcons[tool.panel]}
            title={tool.panel === "containers" ? text(tool.columnsOnly ? "containers.titleColumns" : "containers.title") :
              tool.panel === "hero-patterns" ? text("heroes.title") :
              tool.panel === "template-gallery" ? text("templateGallery.title") :
              tool.panel === "section-library" ? text("sections.title") :
              tool.panel === "divider-gallery" ? text("dividers.title") :
              tool.panel === "shapes" ? text("shapes.title") :
              tool.panel === "page-settings" ? text("tool.pageSettings") : caption(panelTitles[tool.panel])}
            hint={tool.panel === "template-gallery" ? text("templateGallery.noChanges") :
              tool.panel === "section-library" ? text(tool.section ? "sections.noChangesUntilApply" : "sections.noChangesUntilInsert") :
              tool.panel === "divider-gallery" ? text("dividers.previewOnly") :
              tool.panel === "shapes" ? text("shapes.hint") :
              tool.panel === "containers" || tool.panel === "hero-patterns" ? text("tool.pickToAdd") : undefined}
            draftActions={pickers.includes(tool.panel)}
            focusId={tool.focusId}
            onClose={dismissTool}
            closeDisabled={trayBusy}
            status={pickers.includes(tool.panel) ? undefined : (
              <>
                <SaveBadge status={status} onReview={openConflict} />
                {status === "invalid" && issues.length > 0 && (
                  <ul role="alert" className="studio-tool-issues">
                    {issues.slice(0, 3).map((issue) => <li key={issue.path + issue.message}>{issue.message}</li>)}
                  </ul>
                )}
              </>
            )}
          >
            {tool.panel === "containers" ? (
              <ContainerPicker doc={doc} target={containerTarget} columnsOnly={!!tool.columnsOnly} onInsert={(added, choice) => {
                edit(added.doc, added.path);
                setShowInspector(true);
                setTool(null);
                if (choice.endsWith("grid")) updateInspectorView({ tab: "layout", folds: { structure: true } });
                if (getNode(added.doc, added.path)?.type === "columns") {
                  updateInspectorView({ tab: "layout", folds: { structure: true } });
                  requestAnimationFrame(() => document.getElementById("row-layout")?.focus());
                }
              }} />
            ) : tool.panel === "shapes" ? (
              <ShapePicker onChoose={name => {
                const current = docRef.current;
                const added = current && insertNear(current, selected, insertionScope, { type: "icon", props: { name, size: "4rem" } });
                if (!added) return false;
                edit(added.doc, added.path);
                setShowInspector(true);
                updateInspectorView({ tab: "content" });
                setTool(null);
                return true;
              }} />
            ) : tool.panel === "hero-patterns" ? (
              tool.pageId && <Suspense fallback={<p role="status">{text("project.loading")}</p>}>
              <HeroPatterns doc={doc} pageId={tool.pageId} onChoose={(node) => {
                // Media preparation can outlive a save response. Build on the
                // current draft and the page bound when the dialog opened.
                const latest = docRef.current;
                const added = latest && insert(latest, `page:${tool.pageId}`, node, 0);
                if (!added) return;
                edit(added.doc, added.path);
                setShowInspector(true);
                updateInspectorView({ tab: "layout" });
                setTool(null);
              }} />
              </Suspense>
            ) : tool.panel === "divider-gallery" ? (
              <DividerGallery doc={canvasDesign ?? doc} existing={tool.dividerOriginal} onSharedApply={action => {
                const latest = docRef.current, anchor = tool.anchor;
                if (!latest || !anchor || tool.pageId !== page?.id) return false;
                const next = action(latest,anchor);
                if (!next) return false;
                edit(next,anchor);
                setTool(null);
                return true;
              }} onApply={stage => {
                const current = docRef.current;
                if (!current || !tool.pageId || tool.pageId !== page?.id) return false;
                const [latest, node] = stage(current);
                const anchor = tool.anchor ?? "";
                let result;
                if (tool.dividerOriginal) {
                  const at = parsePath(anchor);
                  if (!at?.indexes.length || getNode(latest, anchor) !== tool.dividerOriginal) return false;
                  result = insert(remove(latest, anchor), parentOf(anchor), node, at.indexes[at.indexes.length - 1]);
                } else {
                  result = insertNear(latest, anchor, `page:${tool.pageId}`, node);
                }
                if (!result) return false;
                edit(result.doc, result.path);
                setTool(null);
                return true;
              }} />
            ) : tool.panel === "section-library" ? (
              tool.pageId && <SectionLibraryTool doc={doc} previewDoc={canvasDesign ?? doc} projectId={ws.manifest.id} pageId={tool.pageId}
                existing={tool.section} insertAt={tool.insertAt} onClose={dismissTool}
                trayBusy={trayBusy} onCommitTray={commitSectionTray}
                onOpenHeroPatterns={tool.insertAt || (designsLocked && !prefs.showPaid) ? undefined : () => {
                  if (designsLocked) tools.show("heroes");
                  else if (!tool.section && tool.pageId && tool.pageId === page?.id)
                    setTool({ panel: "hero-patterns", pageId: tool.pageId, sectionFlow: true });
                }} onApply={plan => {
                  const latest = docRef.current;
                  if (trayWriting.current || !latest || !tool.pageId || tool.pageId !== page?.id) return false;
                  const result = plan(latest);
                  if (!result) return false;
                  if (result.doc !== latest) edit(result.doc, result.path);
                  setTool(null);
                  return true;
                }} />
            ) : tool.panel === "template-gallery" ? (
              <Suspense fallback={<p role="status">{text("project.loading")}</p>}>
                <TemplateLibraryTool doc={doc} latestDoc={() => docRef.current} projectId={ws.manifest.id}
                  pageId={tool.pageId ?? ""}
                  onBack={() => setTool({ panel: "structure" })}
                  onApply={(next) => { edit(next, ""); setTool(null); }} />
              </Suspense>
            ) : tool.panel === "page-settings" ? (
              page && <PageSettings doc={doc} pageId={page.id} projectId={ws.manifest.id} latest={() => docRef.current} onChange={edit} onOpen={openPage} />
            ) : tool.panel === "structure" ? (
              <>
              <button type="button" onClick={() => setTool({ panel: "template-gallery", pageId: !postView ? page?.id : undefined })}>
                {text("templateGallery.title")}
              </button>
              <Suspense fallback={<p role="status">{text("project.loading")}</p>}>
              <StructureTool
                doc={doc}
                selected={selected}
                onSelect={(path) => { setSelected(path); setTool(null); }}
                onAdd={(scope, type) => { addNode(scope, type); setTool(null); }}
              />
              </Suspense>
              </>
            ) : (
              <SitePanel
                panel={tool.panel}
                focusId={tool.focusId}
                menuId={tool.menuId}
                partId={tool.partId}
                doc={doc}
                onChange={(next, path) => { edit(next, path); if (path !== undefined) setTool(null); }}
                onSelect={(path) => { setSelected(path); setTool(null); }}
                onInsertImage={insertImage}
              />
            )}
          </ToolDialog>
          </Suspense>
        )}
        {gridDataRequest && <Suspense fallback={<p role="status">{text("project.loading")}</p>}>
          <GridDataDialog source={gridDataRequest.node} into={gridDataRequest.into} stale={gridDataStale}
            onClose={() => setGridDataRequest(null)} onConvert={(node) => {
              const latest = docRef.current, revision = moveRevision.current;
              const { path } = gridDataRequest;
              if (!latest || !revision || revision.design !== gridDataRequest.revision.design ||
                revision.view !== gridDataRequest.revision.view || getNode(latest, path) !== gridDataRequest.node) return false;
              const slot = parsePath(path);
              if (!slot) return false;
              const parentType = slot.indexes.length > 1 ? getNode(latest, parentOf(path))?.type : undefined;
              if (!insertable(latest, slot.scope, parentType, formAround(latest, parentOf(path)) !== "").some(option => option.type === node.type)) return false;
              const next = updateNode(latest, path, () => node);
              if (next === latest) return false;
              edit(next, path);
              setGridDataRequest(null);
              return true;
            }} />
        </Suspense>}
        {pasteRequest && <Suspense fallback={<p role="status">{text("project.loading")}</p>}>
          <PasteDialog stale={pasteStale} onClose={() => setPasteRequest(null)} onInsert={(node) => {
            const latest = docRef.current;
            if (pasteStale || !latest) return false;
            const result = insertNear(latest, pasteRequest.anchor, pasteRequest.scope, node);
            if (!result) return false;
            edit(result.doc, result.path);
            setPasteRequest(null);
            return true;
          }} />
        </Suspense>}
        {listStyleRequest && <Suspense fallback={<p role="status">{text("project.loading")}</p>}>
          <ListStylesDialog doc={doc} selected={selected} opened={listStyleRequest}
            latestDoc={() => docRef.current} onClose={() => setListStyleRequest(null)}
            onChange={(next) => { edit(next); setListStyleRequest(null); }} />
        </Suspense>}
        {layoutGuideOpen && <Suspense fallback={<p role="status">{text("project.loading")}</p>}>
          <LayoutGuideDialog margins={view.layoutGuideMargins} onClose={() => setLayoutGuideOpen(false)} onApply={(layoutGuideMargins) => {
            setView(previous => ({ ...previous, layoutGuideMargins }));
            setLayoutGuideOpen(false);
          }} />
        </Suspense>}
        {prefsOpen && <Suspense fallback={<p role="status">{text("project.loading")}</p>}>
          <PrefsDialog onClose={() => setPrefsOpen(false)} />
        </Suspense>}
        {addingPage && doc && <Suspense fallback={null}>
          <AddPageDialog doc={doc} latest={() => docRef.current} language={pageFilter.language}
            onPage={openPage} onArticles={(next) => { edit(next, ""); setPageFilter(noOutlineFilter); setPostViewState("archive"); }}
            onLanguages={() => { setAddingPage(false); setTool({ panel: "site", focusId: "content-language-tag" }); }}
            onClose={() => setAddingPage(false)} />
        </Suspense>}
        {libraryOpen && (
          <Suspense fallback={<p role="status">{text("project.loading")}</p>}>
          <LibraryDialog
            dir={props.dir}
            canInsert={page || selected ? undefined : text("studio.noPageToInsert")}
            onInsert={insertNode}
            onClose={() => setLibraryOpen(false)}
          />
          </Suspense>
        )}
        {browserDraftsOpen && <Suspense fallback={<p role="status">{text("project.loading")}</p>}>
          <BrowserDraftChooser drafts={browserDrafts} onOpen={openBrowserDraft} onClose={() => setBrowserDraftsOpen(false)} />
        </Suspense>}
        {conflictReview && doc && (
          <Suspense fallback={null}>
          <ConflictReview local={doc} remote={conflictReview} busy={resolvingConflict} message={conflictError}
            onUseSaved={() => void resolveConflict(false)} onUseMine={() => void resolveConflict(true)}
            onClose={() => { if (!resolving.current) setConflictReview(null); }} />
          </Suspense>
        )}
        {exporting && (
          <Suspense fallback={<p role="status">{text("project.loading")}</p>}>
          <ExportDialog
            dir={props.dir}
            targets={ws.targets ?? []}
            kind={ws.manifest.kind}
            doc={doc}
            dirty={status !== "saved"}
            onJump={(path) => {
              const owner = path.split("/", 1)[0];
              const [scope, id] = owner.split(":", 2);
              if (scope === "page" && id) setPageId(id);
              if (scope === "template" && (id === "single" || id === "archive")) setPostViewState(id);
              setCanvasFocus(false);
              showProperties();
              setSelected(path.includes("/") ? path : "");
              setExporting(false);
            }}
            onClose={() => setExporting(false)}
          />
          </Suspense>
        )}
      </div>
    </PaidTools.Provider></AssetsContext.Provider>
  );
}

const saveBadges: Record<SaveState, Message> = {
  saved: "file.saved",
  dirty: "studio.unsaved",
  saving: "studio.saving",
  invalid: "studio.invalid",
  conflict: "studio.conflict",
  error: "studio.saveError",
  recovered: "studio.recovered",
};

function SaveSlot(props: { status: SaveState; onReview: () => void; show: boolean }) {
  const { text } = useText();
  return <div className="save-slot">
    {Object.entries(saveBadges).map(([id, key]) => (
      <span key={id} className={id === "conflict" ? "save-probe with-review" : "save-probe"}
        aria-hidden="true" data-sample={id === "conflict" ? `${text(key)} ${text("studio.reviewConflict")}` : text(key)} />
    ))}
    {props.show && <SaveBadge status={props.status} onReview={props.onReview} />}
  </div>;
}

function SaveBadge(props: { status: SaveState; onReview: () => void }) {
  const { text } = useText();
  const label = text(saveBadges[props.status]);
  return (
    <span className={`save ${props.status}`} role="status">
      <span className="save-caption" title={label}>{label}</span>
      {props.status === "conflict" && (
        <button className="link" onClick={props.onReview}>
          {text("studio.reviewConflict")}
        </button>
      )}
    </span>
  );
}

// BackButton returns to the project list in the same window. Leaving saves
// what is pending and stops this project's live preview.
function BackButton(props: { onBack: () => void }) {
  const { text } = useText();
  return (
    <button className="back" onClick={props.onBack} title={text("studio.backTip")}>
      {text("studio.back")}
    </button>
  );
}
