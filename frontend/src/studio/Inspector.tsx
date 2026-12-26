import SlideNavigation from "./SlideNavigation";
import { PageSectionField } from "./PageSectionField";
import SlideEditing from "./SlideEditing";
import { PrecisionColour } from "./PrecisionColour";
import { colourToken } from "./customColour";
import { GridFollowField } from "./GridFollowField";
import { AnchorField } from "./AnchorField";
import { DownloadButtonField, DownloadListFields } from "./DownloadFields";
import { allowsInlineList } from "./listLayout";
import { applyListItemDetails } from "./listItemDetailsEdit";
import { InlineListField } from "./InlineListField";
import { ListItemMarkerField } from "./ListItemMarkerField";
import { FeatureListField } from "./FeatureListField";
import { StepListField } from "./StepListField";
import { stepListStyle } from "./stepList";
import { itemMarkerMode } from "./listItemMarker";
import { AdaptiveGridFields, GridControls } from "./GridControls";
import { gridSizeOf } from "./gridShape";
import { hasGridPlacement } from "./gridPlacement";
import type { GridGapGuide } from "./gridGapGuides";
import { EmbedSourceField } from "./EmbedSourceField";
import { lazy, Suspense, useId, useRef, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { ImageField, VideoField } from "./assets";
import { ready } from "./ready";
import { RichText, richTypes } from "./richtext";
import { elementTool, usePaidTools } from "./paidTools";
import { StyleEditor } from "./StyleEditor";
import { MeasurementInput } from "./MeasurementInput";
import { ColumnRatioField } from "./ColumnRatioField";
import { ToolDialog } from "./ToolDialog";
import { IconField } from "./IconField";
import type { RenderedElement } from "./measurements";
import { inheritedStyle, inspectorTabs, styleKey, type InspectorTab, type InspectorView, type PreviewDevice } from "./styles";
import { structureIcon } from "./NodeOutline";
import { Icon } from "./icons";
import { describeStructureNode } from "./structureDescription";
import { PropertySection } from "./PropertySection";
import { ListTypeConversion } from "./ListTypeConversion";
import { ListSort } from "./ListSort";
import { nodeFields, primaryLabel } from "./translations";
import { isOwnLanguage } from "./sectionLanguages";
import { hasInspectorTypography, inspectorFieldTab } from "./inspectorCapabilities";
import { BoxAlignmentControls, ItemAlignmentControls } from "./BoxAlignmentControls";
import { arrangementOf, setSelectedAlignment, supportsItemAlignment } from "./boxAlignment";
import {
  choiceNames,
  formAround,
  columnLayouts,
  columnWidths,
  getNode, sameNode,
  insert,
  insertable,
  layoutOf,
  move,
  parsePath,
  remove,
  scopeLabel,
  setProp,
  setRowLayout,
  updateNode,
  wordTokens,
  spec,
  type DNode,
  type Doc,
  type Field,
} from "./doc";

// The inspector edits whatever is selected. Its controls come from the
// vocabulary specs, so a new node type needs no new inspector code.

import { AdvancedCSS } from "./AdvancedCSS";
import { inlineTextTypes } from "./TextWriting";
import { backgroundMode } from "./backgroundChoice";
import { Found, Finding, FoundIn } from "./InspectorFind";
import { BackgroundChoiceFields } from "./BackgroundChoiceFields";

const GridSpanDialog = lazy(() => import("./GridSpanDialog"));
const PublishedPageListFields = lazy(() => import("./PublishedPageListFields"));
const SiteIdentity = lazy(() => import("./panels").then((panels) => ({ default: panels.SiteIdentity })));
const LanguageWords = lazy(() => import("./LanguageWords"));
const ChoiceEditing = lazy(() => import("./ChoiceEditing").then((module) => ({ default: module.ChoiceEditing })));
const FormEditing = lazy(() => import("./FormEditing").then((module) => ({ default: module.FormEditing })));
const SendChoicesField = lazy(() => import("./ChoiceEditing").then((module) => ({ default: module.SendChoicesField })));
const GalleryTools = lazy(() => import("./GalleryTools"));
const TabsEditing = lazy(() => import("./TabsEditing").then((module) => ({ default: module.TabsEditing })));
const ListItemDetailsDialog = lazy(() => import("./ListItemDetailsDialog"));
const VisitorListDialog = lazy(() => import("./VisitorListDialog"));
const containerWidthCopy = {
  en: {
    fill: "Fill parent",
    root: "Uses the available page width. Put a Content-width group inside to keep text readable.",
    nested: "Fills this parent, not the whole canvas. For edge-to-edge, select the outermost container in Structure and choose Full width.",
    other: "Fills the surrounding container in this template or part.",
  },
  fr: {
    fill: "Remplir le parent",
    root: "Utilise la largeur disponible de la page. Pour garder le texte lisible, insérez un groupe de largeur Contenu.",
    nested: "Remplit le bloc parent, pas tout le canevas. Pour aller jusqu’aux bords, sélectionnez le conteneur extérieur dans Structure et choisissez Pleine largeur.",
    other: "Remplit le conteneur parent dans ce modèle ou cet élément réutilisable.",
  },
} as const;


export default function NodeInspector(props: {
  projectDir: string;
  doc: Doc;
  path: string;
  // The language the canvas shows, when it is not the site's own.
  language: string;
  onCanvasText: () => void;
  onSelect: (path: string) => void;
  onWritingChange: (text: string, rich: string) => void;
  latestDoc: () => Doc | null;
  onExpandText: () => void;
  issues: { path: string; message: string }[];
  onInsertImage: (into: string, index: number | undefined, type: "image" | "site-logo") => void;
  rendered?: RenderedElement;
  stylePreview?: Record<string, string>;
  previewDevice: PreviewDevice;
  view: InspectorView;
  onView: (patch: Partial<InspectorView>) => void;
  onChange: (doc: Doc, select?: string) => void;
  onDeleteColumn: (column: string) => void;
  onGridDataConversion?: (path: string) => void;
  onGridGapGuide?: (value: GridGapGuide | null) => void;
}) {
  const { doc, path } = props;
  const { text, caption, number, locale } = useText();
  const node = getNode(doc, path);
  const p = parsePath(path);
  const id = useId();
  const { tab } = props.view;
  const setTab = (tab: InspectorTab) => props.onView({ tab });
  const body = useRef<HTMLDivElement>(null);
  const { find = "", changedOnly = false } = props.view;
  const finding = ready.boxStyles && (find.trim() !== "" || changedOnly);
  const [advancedCSS, setAdvancedCSS] = useState(false);
  const tools = usePaidTools();
  const [rowLayoutDraft, setRowLayoutDraft] = useState<{ row: DNode; layout: string } | null>(null);
  const [adding, setAdding] = useState<"" | "inside" | "after">("");
  const [spanRequest, setSpanRequest] = useState<{ grid: DNode; path: string; anchor: number }>();
  const [detailsRequest, setDetailsRequest] = useState<{ path: string; snapshot: DNode }>();
  const [visitors, setVisitors] = useState<{ path: string; snapshot: DNode }>();
  if (!node || !p) return <p className="muted">{text("inspector.missing")}</p>;
  const s = spec(node.type);
  // What a new element of this kind starts with counts as unchanged.
  const fresh = s?.make(doc).props;
  const parentPath = p.indexes.length > 1 ? `${p.scope}:${p.id}/${p.indexes.slice(0, -1).join("/")}` : `${p.scope}:${p.id}`;
  const parent = p.indexes.length > 1 ? getNode(doc, parentPath) : undefined;
  const index = p.indexes[p.indexes.length - 1];
  const gridCellOwner = node.props?.gridCell === "true" && gridSizeOf(parent) ? parent : undefined;
  const fixedGridCell = hasGridPlacement(gridCellOwner);
  const fixedDefinition = parent?.type === "description-item";
  const owners = p.scope === "page" ? doc.pages : p.scope === "part" ? doc.parts : doc.templates;
  const siblings = parent ? parent.children : owners?.find((item) => item.id === p.id)?.nodes;

  const reorder = (delta: number) => {
    const current = props.latestDoc();
    if (!current || getNode(current, path) !== node) return;
    const next = move(current, path, delta);
    if (next.doc !== current) props.onChange(next.doc, next.path);
  };

  const add = (type: string) => {
    if ((adding === "after" && (fixedGridCell || fixedDefinition)) || node.type === "description-item" && adding === "inside") return;
    if (type === "image" || type === "site-logo") {
      props.onInsertImage(adding === "inside" ? path : parentPath, adding === "inside" ? undefined : index + 1, type);
      setAdding("");
      return;
    }
    const made = spec(type)!.make(doc);
    const r = adding === "inside" ? insert(doc, path, made) : insert(doc, parentPath, made, index + 1);
    setAdding("");
    if (r) props.onChange(r.doc, r.path);
  };

  const choices = (adding === "inside" ? insertable(doc, p.scope, node.type, formAround(doc, path) !== "") : insertable(doc, p.scope, parent?.type, formAround(doc, parentPath) !== ""))
    .filter(option => option.type !== "published-page-list" && (tools.state !== "hidden" || !elementTool(option.type)));
  const toolBehind = (type: string) => tools.state === "open" ? undefined : elementTool(type);

  const arrangement = arrangementOf(node, props.view.device);
  const parentArrangement = parent && supportsItemAlignment(node.type) ? arrangementOf(parent, props.view.device) : null;
  const resourceMenu = node.type === "menu" && node.props?.menuDisplay === "resources";
  const fieldsFor = (item: InspectorTab) => s?.fields.filter((field) =>
    (ready.boxStyles ? inspectorFieldTab(node.type, field.key) : "content") === item &&
    !(ready.boxStyles && node.type === "group" && field.key === "justify") &&
    !(resourceMenu && ["activeStyle", "activeColor", "panelBackdrop", "panelPlacement", "orientation", "overlay", "itemGap", "submenu"].includes(field.key)) &&
    !(ready.boxStyles && node.type === "slideshow" && (field.key === "arrows" || field.key === "dots")) &&
    !(node.type === "menu" && field.key === "panelPlacement" && node.props?.submenu !== "mega") &&
    field.key !== "captionFixedBackground" &&
    !(tools.state !== "open" && ["panelPlacement", "panelBackdrop"].includes(field.key)) &&
    // Dimensions sizes a photo per device; an older single width stays editable.
    !(ready.boxStyles && node.type === "image" && field.key === "width" && !node.props?.width) &&
    !(field.key === "captionTone" && node.props?.captionPlacement !== "overlay") &&
    !(node.type === "list" && node.props?.ordered !== "true" && ["numberStyle", "reversed"].includes(field.key))) ?? [];
  const contentFields = fieldsFor("content");
  const gridSize = gridSizeOf(node);
  const adaptive = node.type === "group" && node.props?.layout === "adaptive-grid";
  const inlineActive = allowsInlineList(node) && !!node.props?.listInlineSeparator;
  const layoutFields = fieldsFor("layout").filter(field => (!gridSize || (field.key !== "layout" && (adaptive || field.key !== "gap"))) &&
    ((!inlineActive && !stepListStyle(node)) || field.key !== "listColumns")).map(field => field.key !== "layout" ||
    // A group with a composition of its own cannot also be a card grid.
    !["imageTextLayout", "sectionFrame", "galleryLayout", "pricingData", "faqMode"].some(key => node.props?.[key]) ? field
    : { ...field, options: field.options?.filter(option => (typeof option === "string" ? option : option.value) !== "adaptive-grid") });
  const inlineField = node.type === "list" && <InlineListField node={node} active={inlineActive} onChange={(value) => {
    const latest = props.latestDoc();
    const current = latest && getNode(latest, path);
    if (latest && current && allowsInlineList(current)) props.onChange(setProp(latest, path, "listInlineSeparator", value));
  }} />;
  const markerField = node.type === "list-item" && itemMarkerMode(doc,path) !== "hidden" &&
    <ListItemMarkerField doc={doc} node={node} path={path} latest={props.latestDoc} onChange={props.onChange} />;
  const featureField = (node.type === "list" || node.type === "list-item") &&
    <FeatureListField doc={doc} node={node} path={path} latest={props.latestDoc} onChange={props.onChange} />;
  const appearanceFields = fieldsFor("appearance");
  const motionFields = fieldsFor("motion");
  const layoutKind = node.type === "group" ? text(gridSize ? "containers.addGrid" : node.props?.layout === "wrap" ? "containers.addWrap" : node.props?.layout === "row" ? "inspector.kindRow" :
    node.props?.layout === "constrained" ? "inspector.kindConstrained" : "inspector.kindStack") : "";
  const kind = node.type === "group" && node.props?.tag && node.props.tag !== "div"
    ? `<${node.props.tag}> · ${layoutKind}` : layoutKind;
  const structure = describeStructureNode(node, { text, caption, number });
  // These follow the screen size chosen above them, like any style.
  const perDevice = (key: string) => ["group", "columns"].includes(node.type) && key === "gap" || node.type === "column" && key === "width";
  const deviceKey = (key: string) => perDevice(key) ? styleKey(key, props.view.device) : key;
  // While another language shows, the original words say which they are.
  const originals = props.language && !isOwnLanguage(doc, path, props.language) ? nodeFields(node) : [];
  const fieldLabel = (f: Field) => `${caption(f.label)}${originals.includes(f.key) ? ` (${primaryLabel(doc)})` : ""}`;
  const renderField = (f: Field) => node.type === "embed" && f.key === "video" ? (
    <EmbedSourceField key={`${path}:embed`} video={node.props?.video ?? ""} provider={node.props?.provider ?? "youtube"}
      onCommit={(video, provider) => props.onChange(setProp(setProp(doc, path, "provider", provider), path, "video", video))} />
  ) : f.kind === "color" ? (() => {
    const value = node.props?.[f.key] ?? "";
    const pick = (next: Doc | null | undefined, slug: string) => {
      if (next && slug !== value && sameNode(getNode(next, path), node)) props.onChange(setProp(next, path, f.key, slug));
    };
    return <div key={f.key} className="field compact property-row">
      <label htmlFor={`f-${f.key}`}>{caption(f.label)}</label>
      <PrecisionColour label={caption(f.label)} usePalette withAlpha value={doc.tokens.colors?.find(c => c.slug === value)?.value}
        palette={{ id: `f-${f.key}`, slug: value, colours: doc.tokens.colors ?? [], standard: text("inspector.none"), onPick: slug => pick(props.latestDoc(), slug) }}
        onApply={hex => {
          const latest = props.latestDoc(), next = latest && colourToken(latest, hex);
          pick(next?.doc, next?.slug ?? "");
        }} />
    </div>;
  })() : node.type === "button" && f.key === "page" ? (
    <PageSectionField key={`${path}:page`} doc={doc} node={node} label={caption(f.label)} onChange={(page, anchor) => {
      const latest = props.latestDoc();
      if (!latest || !sameNode(getNode(latest, path), node)) return;
      props.onChange(setProp(setProp(latest, path, "page", page), path, "pageAnchor", anchor));
    }} />
  ) : node.type === "button" && f.key === "download" ? (
    <DownloadButtonField key={`${path}:download`} label={caption(f.label)} dir={props.projectDir} node={node} path={path} latest={props.latestDoc} onChange={props.onChange} />
  ) : f.key === "captionTone" ? (() => {
    const tone = node.props?.captionTone ?? "";
    const fixed = node.props?.captionFixedBackground ?? "";
    const options = fixed ? { ...f, options: [...(f.options ?? []), { value: "custom", label: "Custom colour" }] } : f;
    const setLabel = (key: string, value: string, clear = false) => {
      const latest = props.latestDoc();
      if (!latest || !sameNode(getNode(latest, path), node)) return;
      const next = setProp(latest, path, key, value);
      props.onChange(clear ? setProp(next, path, "captionFixedBackground", "") : next);
    };
    return <div key={f.key}>
      <FieldControl doc={doc} field={options} value={fixed ? "custom" : tone}
        onChange={value => { if (value !== "custom") setLabel("captionTone", value, true); }} />
      <PrecisionColour label={caption(f.label)} value={fixed || (tone === "light" ? "#f6f5ef" : tone === "blue" ? "#273b75" : "#202733")}
        onApply={hex => setLabel("captionFixedBackground", hex)} />
    </div>;
  })() : f.key === "text" && richTypes.has(node.type) ? (
    <div key={f.key} className="inspector-writing">
      <RichText
        key={`${path}:text`}
        id="f-text"
        label={fieldLabel(f)}
        text={node.props?.text ?? ""}
        rich={node.props?.rich ?? ""}
        {...wordTokens(doc)}
        colourPicker={apply => <PrecisionColour label={text("rich.colours")} usePalette keepFocusOnApply
          onApply={hex => {
            const latest = props.latestDoc();
            if (!latest || !sameNode(getNode(latest, path), node)) return;
            const next = colourToken(latest, hex);
            if (!next) return;
            apply(next.slug, { value: hex, commit: (text, rich) => {
              props.onChange(setProp(setProp(next.doc, path, "text", text), path, "rich", rich));
            } });
          }} />}
        onChange={props.onWritingChange}
      />
      {!props.language && <div className="writing-launch">
        {inlineTextTypes.has(node.type) && <button type="button" onClick={props.onCanvasText}>{text("writing.canvas")}</button>}
        <button type="button" onClick={props.onExpandText}>{text("writing.expand")}</button>
      </div>}
    </div>
  ) : (
    <FieldControl
      key={f.key}
      changed={inspectorFieldTab(node.type, f.key) !== "content" && (node.props?.[deviceKey(f.key)] ?? "") !== (fresh?.[f.key] ?? "")}
      field={f.key === "submenu" && tools.state !== "open" && node.props?.submenu !== "mega" ?
        { ...f, options: f.options?.filter(option => option.value !== "mega") } : originals.includes(f.key) ? { ...f, label: fieldLabel(f) } : f}
      doc={doc}
      value={node.props?.[deviceKey(f.key)] ?? ""}
      inherited={perDevice(f.key) ? inheritedStyle(node, f.key, props.view.device) : ""}
      onChange={(v) => {
        // Plain edits replace formatted text, which must hold the same words.
        const latest = props.latestDoc();
        const current = latest && getNode(latest, path);
        if (!latest || !current || current.type !== node.type) return;
        const next = setProp(latest, path, deviceKey(f.key), v);
        props.onChange(f.key === "text" && current.props?.rich ? setProp(next, path, "rich", "") : next);
      }}
    />
  );
  const outerPageContainer = p?.scope === "page" && p.indexes.length === 1;
  const widthCopy = containerWidthCopy[locale];
  const widthPresets = (node.type === "group" || node.type === "columns") && (
    <div className="field compact property-row">
      <label htmlFor={`${id}-container-width`}>{text("inspector.containerWidth")}</label>
      <select id={`${id}-container-width`} value={node.props?.containerWidth ?? ""}
        aria-describedby={`${id}-container-width-help`}
        onChange={(e) => props.onChange(setProp(doc, path, "containerWidth", e.target.value))}>
        <option value="">{text("inspector.widthDefault")}</option>
        <option value="content">{text("inspector.widthContent")}</option>
        <option value="wide">{text("inspector.widthWide")}</option>
        <option value="full">{outerPageContainer ? text("inspector.widthFull") : widthCopy.fill}</option>
      </select>
      <p id={`${id}-container-width-help`} className="muted small">{node.props?.containerWidth === "full"
        ? outerPageContainer ? widthCopy.root : p?.scope === "page" ? widthCopy.nested : widthCopy.other
        : text("inspector.widthPresetHelp")}</p>
    </div>
  );
  const chooseRowLayout = (layout: string) => {
    const current = props.latestDoc();
    const row = current && getNode(current, path);
    const widths = columnWidths(layout);
    if (!current || row?.type !== "columns" || !widths) return;
    if ((row.children ?? []).slice(widths.length).some(cell => (cell.children?.length ?? 0) > 0)) {
      setRowLayoutDraft({ row, layout });
      return;
    }
    props.onChange(setRowLayout(current, path, layout));
  };
  const confirmRowLayout = () => {
    if (!rowLayoutDraft) return;
    const current = props.latestDoc();
    if (!current || getNode(current, path) !== rowLayoutDraft.row) return;
    props.onChange(setRowLayout(current, path, rowLayoutDraft.layout));
    setRowLayoutDraft(null);
  };
  const columnControls = node.type === "columns" && (
    <div className="field">
      <span id="row-layout-label">{text("inspector.cells")}</span>
      <div id="row-layout" className="layout-picker" role="radiogroup" aria-labelledby="row-layout-label" tabIndex={-1}>
        {columnLayouts.map((l) => (
          <button
            key={l.id}
            type="button"
            role="radio"
            aria-checked={layoutOf(node) === l.id}
            aria-label={caption(l.label)}
            title={caption(l.label)}
            data-layout={l.id}
            onClick={() => chooseRowLayout(l.id)}
          >
            {l.widths.map((w, i) => <span key={i} style={w ? { flex: `0 0 ${w}` } : undefined} />)}
          </button>
        ))}
      </div>
      <p className="muted small">{text("inspector.cellsHelp")}</p>
      <label className="section-pricing-check">
        <input type="checkbox" checked={node.props?.columnSeparators === "true"} onChange={event => {
          const current = props.latestDoc();
          if (current && getNode(current, path)?.type === "columns") {
            props.onChange(setProp(current, path, "columnSeparators", event.target.checked ? "true" : ""));
          }
        }} />{text("inspector.columnSeparators")}
      </label>
      <ColumnRatioField adding={false} currentCount={node.children?.length ?? 0} onApply={chooseRowLayout} />
      <FieldControl
        field={{ key: "mobileColumns", kind: "select", label: text("inspector.phoneRowLayout"), options: [
          { value: "", label: text("inspector.phoneRowStack") },
          { value: "keep", label: text("inspector.phoneRowKeep") },
          { value: "pairs", label: text("inspector.phoneRowPairs") },
          { value: "scroll", label: text("inspector.phoneRowScroll") },
        ] }}
        doc={doc}
        value={node.props?.mobileColumns ?? ""}
        onChange={value => {
          const current = props.latestDoc();
          if (current && getNode(current, path) === node && (value === "" || value === "keep" || value === "pairs" || value === "scroll")) {
            props.onChange(setProp(current, path, "mobileColumns", value));
          }
        }}
      />
      <FieldControl
        field={{ key: "tabletColumns", kind: "select", label: text("inspector.tabletRowLayout"), options: [
          { value: "", label: text("inspector.phoneRowKeep") }, { value: "stack", label: text("inspector.tabletRowStack") },
        ] }}
        doc={doc}
        value={node.props?.tabletColumns ?? ""}
        onChange={value => {
          const current = props.latestDoc();
          if (current && getNode(current, path) === node) props.onChange(setProp(current, path, "tabletColumns", value));
        }}
      />
      <FieldControl
        field={{ key: "cardHeights", kind: "select", label: locale === "fr" ? "Hauteur des cartes" : "Card heights", options: locale === "fr"
          ? [{ value: "", label: "Selon le contenu" }, { value: "equal", label: "Toutes comme la plus haute" }]
          : [{ value: "", label: "As tall as their content" }, { value: "equal", label: "All as tall as the tallest" }] }}
        doc={doc}
        value={node.props?.cardHeights ?? ""}
        onChange={value => {
          const current = props.latestDoc();
          if (current && getNode(current, path) === node) props.onChange(setProp(current, path, "cardHeights", value));
        }}
      />
    </div>
  );
  const labels = {
    content: "inspector.contentTab", layout: "inspector.layoutTab",
    appearance: "inspector.appearanceTab", motion: "inspector.motionTab",
  } as const;

  const languageWords = !!doc.site?.locales?.some((item) => item.onPage) && <Suspense fallback={null}>
    <LanguageWords key={path} doc={doc} path={path} node={node} language={props.language} latest={props.latestDoc} onChange={props.onChange} />
  </Suspense>;

  return (
    <Finding.Provider value={finding}>
    <div className="inspector-body" ref={body}>
      {rowLayoutDraft && (
        <ToolDialog title={text("inspector.mergeColumnsTitle")} hint={text("inspector.mergeColumnsHint")}
          size="compact" icon="columns" focusId={`${id}-cancel-columns`} onClose={() => setRowLayoutDraft(null)}
          actions={<>
            <button id={`${id}-cancel-columns`} type="button" onClick={() => setRowLayoutDraft(null)}>{text("common.cancel")}</button>
            <button className="primary" type="button" disabled={node !== rowLayoutDraft.row}
              onClick={confirmRowLayout}>{text("inspector.mergeColumns")}</button>
          </>}>
          {node !== rowLayoutDraft.row
            ? <p role="alert">{text("inspector.mergeColumnsStale")}</p>
            : <p className="muted small">{text("inspector.mergeColumnsUndo")}</p>}
        </ToolDialog>
      )}
      <div className="inspector-head">
        <details className="editor-inspector-context">
          <summary className="inspector-selection">
            <Icon name={structureIcon(node)} size={16} />
            <h3>{caption(s?.label ?? node.type)}</h3>
            {props.rendered && (
              <span className="inspector-canvas-size" title={text("inspector.canvasSize")}>
                <strong aria-label={text("inspector.canvasSize")} data-canvas-size>{text("inspector.canvasDimensions", {
                  width: number.format(props.rendered.width), height: number.format(props.rendered.height),
                })}</strong>
              </span>
            )}
            <Icon name="forward" size={11} />
          </summary>
          <div className="editor-inspector-path muted" aria-label={text("inspector.selectionPath")}>
            <span>{text("inspector.scope", {
              scope: text(p.scope === "page" ? "studio.page" : p.scope === "part" ? "inspector.part" : "studio.template"),
              name: scopeLabel(doc, p),
            })}</span>
            {p.indexes.slice(1).map((_, depth) => {
              const ancestorPath = `${p.scope}:${p.id}/${p.indexes.slice(0, depth + 1).join("/")}`;
              const ancestor = getNode(doc, ancestorPath);
              return ancestor && <span key={ancestorPath}>{caption(spec(ancestor.type)?.label ?? ancestor.type)}</span>;
            })}
          </div>
          {(kind || structure || node.props?.tag) && <p className="muted inspector-selection-detail">
            {[node.props?.tag, kind, structure].filter(Boolean).join(" · ")}
          </p>}
        </details>
        <button type="button" className="inspector-head-action" onClick={() => reorder(-1)} disabled={fixedGridCell || fixedDefinition || index === 0}
          aria-label={text("menu.moveUpTitle")} title={text("menu.moveUpTitle")}><Icon name="up" size={15} /></button>
        <button type="button" className="inspector-head-action" onClick={() => reorder(1)} disabled={fixedGridCell || fixedDefinition || index + 1 >= (siblings?.length ?? 0)}
          aria-label={text("menu.moveDownTitle")} title={text("menu.moveDownTitle")}><Icon name="down" size={15} /></button>
        {node.props?.gridCell !== "true" && node.type !== "slide" && !fixedDefinition && <button type="button" className="inspector-head-action danger"
          onClick={() => node.type === "column" ? props.onDeleteColumn(path) : props.onChange(remove(doc, path), "")}
          aria-label={text("history.delete")} title={text("history.delete")}><Icon name="trash" size={15} /></button>}
      </div>
      {props.issues.map((i) => (
        <p key={i.path + i.message} className="banner error small" role="alert">
          {i.message}
        </p>
      ))}
      {ready.boxStyles && (
        <div className="inspector-tabs" role="tablist" aria-label={text("inspector.propertyTabs")}>
          {inspectorTabs.map((item, index) => (
            <button
              key={item}
              id={`${id}-${item}-tab`}
              type="button"
              role="tab"
              data-inspector-tab={item}
              aria-selected={!finding && tab === item}
              title={text(labels[item])}
              aria-controls={`${id}-${item}`}
              tabIndex={tab === item ? 0 : -1}
              onClick={() => setTab(item)}
              onKeyDown={(e) => {
                if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
                e.preventDefault();
                const forward = (e.key === "ArrowRight") !== (getComputedStyle(e.currentTarget).direction === "rtl");
                const last = inspectorTabs.length - 1;
                const next = e.key === "Home" ? inspectorTabs[0] : e.key === "End" ? inspectorTabs[last] :
                  inspectorTabs[(index + (forward ? 1 : last)) % inspectorTabs.length];
                setTab(next);
                document.getElementById(`${id}-${next}-tab`)?.focus();
              }}
            >
              {text(labels[item])}
            </button>
          ))}
        </div>
      )}
      {ready.boxStyles && <Found body={body} query={find} changedOnly={changedOnly} />}
      <div
        className="inspector-pane"
        id={ready.boxStyles ? `${id}-content` : undefined}
        role={ready.boxStyles ? "tabpanel" : undefined}
        aria-labelledby={ready.boxStyles ? `${id}-content-tab` : undefined}
        hidden={ready.boxStyles && tab !== "content" && !finding}
      >
        <FoundIn>{text(labels.content)}</FoundIn>
        {node.props?.sectionSample === "true" && (
          <div className="field">
            <p className="muted small">{text("sections.unreviewed")}</p>
            <button type="button" onClick={() => {
              const latest = props.latestDoc();
              if (latest && getNode(latest, path) === node) props.onChange(setProp(latest, path, "sectionSample", ""));
            }}>{text("sections.keepCopy")}</button>
          </div>
        )}
        {props.language && languageWords}
        {node.type === "slideshow" && (
          <SlideEditing show={path} owner={node} latest={props.latestDoc} change={props.onChange}
            select={props.onSelect} image={props.onInsertImage} background={() => setTab("appearance")} />
        )}
        {node.type === "slide" && parent?.type === "slideshow" && (
          <SlideEditing show={parentPath} owner={parent} index={index} latest={props.latestDoc} change={props.onChange}
            select={props.onSelect} image={props.onInsertImage} background={() => setTab("appearance")} />
        )}
        {(node.type === "tabs" || node.type === "tab") && <Suspense fallback={null}>
          <TabsEditing key={path} path={path} node={node} latest={props.latestDoc} onChange={props.onChange} onSelect={props.onSelect} />
        </Suspense>}
        {node.type === "site-title" && <Suspense fallback={null}><SiteIdentity doc={doc} onChange={props.onChange} /></Suspense>}
        {contentFields.map(renderField)}
        {!props.language && languageWords}
        {(node.type === "choice" || node.type === "choice-option") && <Suspense fallback={null}>
          <ChoiceEditing key={path} path={path} node={node} latest={props.latestDoc} onChange={props.onChange} onSelect={props.onSelect} />
        </Suspense>}
        {(node.type === "form" || node.type === "form-field") && <Suspense fallback={null}>
          <FormEditing key={path} path={path} node={node} doc={doc} latest={props.latestDoc} onChange={props.onChange} onSelect={props.onSelect} />
        </Suspense>}
        {node.type === "button" && (node.props?.sendChoices || choiceNames(props.doc).size > 0) && <Suspense fallback={null}>
          <SendChoicesField key={path} path={path} node={node} latest={props.latestDoc} onChange={props.onChange} />
        </Suspense>}
        <Suspense fallback={null}>
          <GalleryTools key={`${path}:filter`} doc={doc} path={path} node={node} latest={props.latestDoc} onChange={props.onChange} />
        </Suspense>
        {["button", "heading", "paragraph", "details"].includes(node.type) && <LabelIconControls
          value={node.props?.labelIcon ?? ""} position={node.props?.labelIconPosition ?? ""}
          gap={node.props?.labelIconGap ?? ""} size={node.props?.labelIconSize ?? ""} type={node.type}
          edit={(key, value) => {
            const latest = props.latestDoc();
            if (!latest || !sameNode(getNode(latest, path), node)) return;
            props.onChange(setProp(latest, path, key, value));
          }} />}
        {node.type === "published-page-list" && <Suspense fallback={<p className="muted small" role="status">{text("project.loading")}</p>}>
          <PublishedPageListFields node={node} path={path} latest={props.latestDoc} onChange={props.onChange} />
        </Suspense>}
        {node.type === "download-list" && <DownloadListFields key={`${path}:downloads`} dir={props.projectDir} node={node} path={path} latest={props.latestDoc} onChange={props.onChange} />}
        {node.type === "slideshow" && <p className="muted small">{text("studio.slideshowElsewhere")}</p>}
        {resourceMenu && <p className="muted small">{caption("Resource links follow the selected menu.")}</p>}
        {(node.type === "list" || node.type === "list-item" && parent?.type === "list") && (
          <div className="field compact"><button type="button" className="btn small" aria-haspopup="dialog" onClick={() => setVisitors({path, snapshot:node})}>
            {node.type === "list" ? (locale === "fr" ? "Outils de liste pour les visiteurs…" : "Visitor list tools…") :
              (locale === "fr" ? "Modifier la catégorie…" : "Edit category…")}
          </button></div>
        )}
        {node.type === "list-item" && parent?.type === "list" && <>
          <div className="field"><button type="button" className="btn small" onClick={() => setDetailsRequest({path, snapshot: node})}>
            {locale === "fr" ? "Modifier les détails…" : "Edit item details…"}
          </button></div>
          <ListTypeConversion key={path} path={parentPath} list={parent} item={index} doc={doc}
            latestDoc={props.latestDoc} onChange={props.onChange} />
          <ListSort key={`sort:${path}`} path={parentPath} list={parent} item={index} doc={doc}
            latestDoc={props.latestDoc} onChange={props.onChange} />
        </>}
        {!ready.boxStyles && columnControls}
        {ready.s6b && !(node.type === "list" && Object.keys(node.props ?? {}).some(key => key.startsWith("visitor"))) && (
          <AnchorField key={`${path}:anchor`} doc={doc} path={path} value={node.props?.anchor ?? ""}
            onChange={(v) => { const latest = props.latestDoc(); if (latest) props.onChange(setProp(latest, path, "anchor", v)); }} />
        )}
        {s?.fields.length === 0 && node.type !== "download-list" && node.type !== "published-page-list" && !ready.boxStyles && <p className="muted">{text("inspector.noSettings")}</p>}
      </div>
      {visitors && <Suspense fallback={<p className="muted small" role="status">{text("project.loading")}</p>}>
        <VisitorListDialog doc={doc} {...visitors} latest={props.latestDoc}
          stale={visitors.path !== path || getNode(doc, visitors.path) !== visitors.snapshot}
          onClose={() => setVisitors(undefined)} onApply={next => {
            if (visitors.path === path) props.onChange(next, path);
            setVisitors(undefined);
          }} />
      </Suspense>}
      {detailsRequest && <Suspense fallback={<p className="muted small" role="status">{text("project.loading")}</p>}>
        <ListItemDetailsDialog snapshot={detailsRequest.snapshot}
          stale={detailsRequest.path !== path || getNode(doc, detailsRequest.path) !== detailsRequest.snapshot}
          onClose={() => setDetailsRequest(undefined)} onApply={details => {
            const latest = props.latestDoc();
            if (!latest || detailsRequest.path !== path) return false;
            const next = applyListItemDetails(latest, path, detailsRequest.snapshot, details);
            if (!next) return false;
            setDetailsRequest(undefined);
            if (next !== latest) props.onChange(next, path);
            return true;
          }} />
      </Suspense>}
      {spanRequest && <Suspense fallback={null}>
        <GridSpanDialog doc={doc} {...spanRequest} latest={props.latestDoc} onApply={props.onChange}
          onClose={() => setSpanRequest(undefined)} />
      </Suspense>}
      {ready.boxStyles && (
        <StyleEditor doc={doc} path={path} rendered={props.rendered} previewDevice={props.previewDevice} stylePreview={props.stylePreview}
          onChange={(d) => props.onChange(d)}
          inspector={{ id, view: props.view, onView: props.onView,
            sectionsBefore: {
              layout: <>
                {(layoutFields.length > 0 || columnControls || widthPresets || inlineField || markerField || featureField || gridCellOwner || adaptive) && <PropertySection title={text("inspector.structure")} icon="columns" summary={text("style.allDevices")}
                  open={props.view.folds.structure ?? true}
                  onOpen={(open) => props.onView({ folds: { structure: open } })}>
                  {widthPresets}
                  {layoutFields.map(renderField)}
                  {inlineField}
                  {markerField}
                  {featureField}
                  {node.type === "list" && <StepListField doc={doc} path={path} node={node} latest={props.latestDoc} onChange={props.onChange} />}
                  {gridCellOwner && <button type="button" aria-haspopup="dialog" onClick={() => setSpanRequest({ grid: gridCellOwner, path: parentPath, anchor: index })}>
                    {text("containers.gridSpanOpen")}
                  </button>}
                  {adaptive && <AdaptiveGridFields key={`${path}:${node.props?.gridMinCardWidth}`}
                    width={node.props?.gridMinCardWidth ?? ""}
                    tracks={props.rendered?.path === path ? props.rendered.values.gridTracks ?? "" : ""}
                    onApply={value => {
                      const latest = props.latestDoc();
                      if (latest && getNode(latest, path)?.props?.layout === "adaptive-grid") {
                        props.onChange(setProp(latest, path, "gridMinCardWidth", value));
                      }
                    }} />}
                  {node.type === "group" && !adaptive && <GridControls key={`${path}:${gridSize?.columns}:${gridSize?.rows}:${node.props?.layout}`}
                    node={node} onChange={next => props.onChange(updateNode(doc, path, () => next))}
                    guidePath={path} guide={props.onGridGapGuide}
                    onConvertData={props.onGridDataConversion ? () => props.onGridDataConversion?.(path) : undefined}
                    onGapChange={values => {
                      const latest = props.latestDoc();
                      if (!latest || !gridSizeOf(getNode(latest, path))) return;
                      let next = latest;
                      for (const [key, value] of Object.entries(values)) next = setProp(next, path, key, value);
                      if (next !== latest) props.onChange(next);
                    }} />}
                  {gridSize && <GridFollowField doc={doc} path={path} node={node} latest={props.latestDoc} onChange={props.onChange} />}
                  {columnControls}
                  {arrangement && <BoxAlignmentControls key={`${path}:${props.view.device}`} node={node} device={props.view.device}
                    onSet={(key, v) => props.onChange(setProp(doc, path, styleKey(key, props.view.device), v))}
                    onSetItems={(picked, v) => {
                      const next = setSelectedAlignment(doc, path, picked, props.view.device, v);
                      if (next !== doc) props.onChange(next);
                    }} />}
                </PropertySection>}
                {parentArrangement && <PropertySection title={text("inspector.itemPosition")} icon="columns"
                  open={props.view.folds.itemAlignment ?? true}
                  onOpen={open => props.onView({ folds: { itemAlignment: open } })}>
                  <ItemAlignmentControls node={node} arrangement={parentArrangement} device={props.view.device}
                    onSet={value => props.onChange(setProp(doc, path, styleKey("alignSelf", props.view.device), value))} />
                </PropertySection>}
              </>,
              appearance: node.type === "group" ? (
                <PropertySection title={locale === "fr" ? "Image, diaporama ou vidéo" : "Picture, slideshow or video"} icon="image" summary={text("style.allDevices")}
                  open={props.view.folds.backgroundChoice ?? (p.indexes.length === 1 || node.props?.tag === "section" || backgroundMode(node) !== "")}
                  onOpen={(open) => props.onView({ folds: { backgroundChoice: open } })}>
                  <BackgroundChoiceFields key={path} path={path} node={node} device={props.view.device} latest={props.latestDoc} onChange={props.onChange} />
                </PropertySection>
              ) : (appearanceFields.length > 0 || node.type === "slideshow") && (
                <PropertySection title={text("inspector.elementAppearance")} icon="background" summary={text("style.allDevices")}
                  open={props.view.folds.elementAppearance ?? true}
                  onOpen={(open) => props.onView({ folds: { elementAppearance: open } })}>
                  {node.type === "slideshow" && <SlideNavigation node={node} path={path} latest={props.latestDoc} onChange={props.onChange} />}
                  {appearanceFields.map(renderField)}
                </PropertySection>
              ),
              motion: motionFields.length > 0 && (
                <PropertySection title={text("inspector.playback")} icon="history" summary={text("style.allDevices")}
                  open={props.view.folds.playback ?? true}
                  onOpen={(open) => props.onView({ folds: { playback: open } })}>
                  {motionFields.map(renderField)}
                </PropertySection>
              ),
            },
            appearanceEnd: <>
              <RenderedAppearance rendered={props.rendered} typography={hasInspectorTypography(node.type)} />
              {node.props?.dividerStyleRef && <p className="muted small">{locale === "fr" ?
                "Modifiez le style partagé dans la galerie des séparateurs." : "Edit the shared rule in the Dividers gallery."}</p>}
              {tools.state !== "hidden" && !node.props?.dividerStyleRef && !["table-row", "table-cell", "social-link"].includes(node.type) &&
                <button type="button" className="element-css-open" aria-haspopup="dialog" title={tools.state === "locked" ? text("ribbon.paid") : undefined}
                  onClick={() => tools.state === "open" ? setAdvancedCSS(true) : tools.show("element-code")}>{text("advancedCss.open")}{tools.state === "locked" && <Icon name="lock" size={13} />}</button>}
              {advancedCSS && <AdvancedCSS
                value={node.props?.[styleKey("advancedCss", props.view.device)] ?? ""}
                inherited={inheritedStyle(node, "advancedCss", props.view.device)}
                scope={text(props.view.device === "mobile" ? "studio.device.mobile" : props.view.device === "tablet"
                  ? "studio.device.tablet" : props.view.device === "desktop" ? "studio.device.desktop" : "style.allDevices")}
                onClose={() => setAdvancedCSS(false)} onApply={value => {
                  props.onChange(setProp(doc, path, styleKey("advancedCss", props.view.device), value));
                  setAdvancedCSS(false);
                }} />}
            </>,
          }} />
      )}

      <div className="tool-row inspector-actions">
        {s?.container && (
          <button disabled={node.type === "description-item"} aria-expanded={adding === "inside"} onClick={() => setAdding(adding === "inside" ? "" : "inside")}>{text("inspector.addInside")}</button>
        )}
        <button disabled={fixedGridCell || fixedDefinition} aria-expanded={adding === "after"} onClick={() => setAdding(adding === "after" ? "" : "after")}>{text("inspector.addAfter")}</button>
      </div>
      {adding && (
        // The list opens at the foot of a long panel: bring it into view.
        <div key={adding} className="palette" role="menu" ref={list => list?.scrollIntoView({ block: "nearest" })}>
          {choices.map((c) => (
            <button key={c.type} role="menuitem" title={toolBehind(c.type) && text("ribbon.paid")}
              onClick={() => { const tool = toolBehind(c.type); if (tool) tools.show(tool); else add(c.type); }}>
              {caption(c.label)}{toolBehind(c.type) && <Icon name="lock" size={12} />}
            </button>
          ))}
        </div>
      )}
    </div>
    </Finding.Provider>
  );
}

function RenderedAppearance({ rendered, typography }: { rendered?: RenderedElement; typography: boolean }) {
  const { text } = useText();
  if (!rendered) return <p className="muted small">{text("inspector.notRendered")}</p>;
  const p = rendered.values;
  return (
    <details className="inspector-rendered">
      <summary>{text("inspector.renderedAppearance")}</summary>
      <dl>
        <dt>{text("inspector.canvasFill")}</dt>
        <dd><span className="inspector-colour-chip" style={{ backgroundColor: p.background }} aria-hidden="true" /> {p.background}
          {rendered.hasBackgroundImage && <small>{text("inspector.canvasFillImage")}</small>}</dd>
        {typography && <>
        <dt>{text("inspector.canvasInk")}</dt>
        <dd><span className="inspector-colour-chip" style={{ backgroundColor: p.color }} aria-hidden="true" /> {p.color}</dd>
        <dt>{text("inspector.canvasFont")}</dt><dd>{p.fontFamily}</dd>
        <dt>{text("inspector.canvasFontMetrics")}</dt><dd>{p.fontSize} / {p.fontWeight}</dd>
        <dt>{text("inspector.canvasLineHeight")}</dt><dd>{p.lineHeight}</dd>
        </>}
        <dt>{text("inspector.canvasRadius")}</dt><dd>{p.borderRadius}</dd>
        <dt>{text("inspector.canvasPadding")}</dt><dd>{p.padding}</dd>
        <dt>{text("inspector.canvasMargin")}</dt><dd>{p.margin}</dd>
      </dl>
    </details>
  );
}

function LabelIconControls({ value, position, gap, size, type, edit }: {
  value: string;
  position: string;
  gap: string;
  size: string;
  type: string;
  edit: (key: "labelIcon" | "labelIconPosition" | "labelIconGap" | "labelIconSize", value: string) => void;
}) {
  const { text } = useText();
  return <div className="field compact">
    <IconField value={value} onChange={name => edit("labelIcon", name)} />
    {value && <>
      {type !== "details" && <label>
        {text("inspector.labelIconPosition")}
        <select value={position} onChange={event => edit("labelIconPosition", event.target.value)}>
          <option value="">{text("inspector.labelIconBefore")}</option>
          <option value="end">{text("inspector.labelIconAfter")}</option>
          {type !== "details" && <option value="edge">{text("inspector.labelIconEdge")}</option>}
        </select>
      </label>}
      <label htmlFor="f-labelIconGap">{text("inspector.labelIconGap")}</label>
      <MeasurementInput id="f-labelIconGap" label={text("inspector.labelIconGap")} kind="length" value={gap}
        place="0.42em" onChange={value => edit("labelIconGap", value)} />
      <label htmlFor="f-labelIconSize">{text("inspector.labelIconSize")}</label>
      <MeasurementInput id="f-labelIconSize" label={text("inspector.labelIconSize")} kind="length" value={size}
        place="1em" onChange={value => edit("labelIconSize", value)} />
      <button type="button" onClick={() => edit("labelIcon", "")}>{text("inspector.removeLabelIcon")}</button>
    </>}
  </div>;
}

function FieldControl(props: { changed?: boolean; field: Field; doc: Doc; value: string; inherited?: string; onChange: (v: string) => void }) {
  const { field: f, doc, value } = props;
  const { text, caption } = useText();
  const id = `f-${f.key}`;
  let control;
  switch (f.kind) {
    case "icon":
      return <IconField value={value} onChange={props.onChange} />;
    case "longtext":
      control = <textarea id={id} rows={4} value={value} onChange={(e) => props.onChange(e.target.value)} />;
      break;
    case "select":
      control = (
        <select id={id} value={value} onChange={(e) => props.onChange(e.target.value)}>
          {f.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {caption(o.label)}
            </option>
          ))}
        </select>
      );
      break;
    case "page":
      control = (
        <select id={id} value={value} onChange={(e) => props.onChange(e.target.value)}>
          <option value="">{text("inspector.none")}</option>
          {doc.pages?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      );
      break;
    case "menu":
      control = (
        <select id={id} value={value} onChange={(e) => props.onChange(e.target.value)}>
          {doc.menus?.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      );
      break;
    case "part":
      control = (
        <select id={id} value={value} onChange={(e) => props.onChange(e.target.value)}>
          {doc.parts?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      );
      break;
    case "image":
      control = <ImageField id={id} value={value} onChange={props.onChange} required={f.required} />;
      break;
    case "video":
      control = <VideoField id={id} value={value} onChange={props.onChange} />;
      break;
    case "length":
      control = <MeasurementInput id={id} label={caption(f.label)} kind="length" value={value}
        fallback={props.inherited} place={props.inherited || text("inspector.length")} onChange={props.onChange} />;
      break;
    default:
      control = (
        <input
          id={id}
          value={value}
          placeholder={f.kind === "url" ? "https://…" : ""}
          onChange={(e) => props.onChange(e.target.value)}
        />
      );
  }
  return (
    <div className={`field compact${["select", "page", "menu", "part", "length"].includes(f.kind ?? "") ? " property-row" : ""}`} data-changed={props.changed || undefined}>
      <label htmlFor={id}>
        {caption(f.label)}
        {f.required && <span aria-hidden> *</span>}
      </label>
      {control}
    </div>
  );
}
