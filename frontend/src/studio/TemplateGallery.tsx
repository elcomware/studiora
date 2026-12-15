import { useId, useState, type ReactNode } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import type { DNode, Part, Template } from "./doc";
import { Icon } from "./icons";
import "./template-gallery.css";

export interface TemplateGalleryChoice {
  id: string;
  name: string;
  template: Template;
  description?: string;
  image?: string;
  mobileImage?: string;
  suggested?: boolean;
  current?: boolean;
  disabled?: string;
}

type Region = "header" | "main" | "footer" | "part";
type Sketch = {
  regions: Region[];
  hasTitle: boolean;
  width: string;
  sidebar?: { side: "left" | "right"; width?: string };
};

// Read the template, not its name or a promotional preset thumbnail. The
// drawing exposes actual regions but is not a pixel-level rendered site.
export function templateSketch(template: Template, parts?: Part[] | null): Sketch {
  const regions: Region[] = [];
  let hasTitle = false;
  let width = "wide";
  const add = (region: Region) => {
    if (!regions.includes(region) || region === "part") regions.push(region);
  };
  const visit = (nodes: DNode[] | null | undefined, contentWidth: string) => {
    for (const node of nodes ?? []) {
      const tag = node.props?.tag;
      if (node.type === "part") {
        const area = parts?.find((part) => part.id === node.props?.ref)?.area;
        add(area === "header" || area === "footer" ? area : "part");
        continue;
      }
      if (tag === "header" || tag === "footer") {
        add(tag);
        continue;
      }
      if (tag === "main" || node.type === "content") add("main");
      if (node.type === "content") width = node.props?.maxWidth || node.props?.boxWidth || contentWidth;
      if (node.type === "page-title") hasTitle = true;
      visit(node.children, node.props?.maxWidth || node.props?.boxWidth ||
        (node.props?.layout === "constrained" ? "constrained" : contentWidth));
    }
  };
  visit(template.nodes, "wide");
  const sidebar = template.sidebar && { side: template.sidebar.side, width: template.sidebar.width };
  return { regions, hasTitle, width, sidebar: sidebar || undefined };
}

function SketchPreview({ sketch, mobile }: { sketch: Sketch; mobile: boolean }) {
  const { text } = useText();
  const label = { header: "templateGallery.header", main: "templateGallery.main", footer: "templateGallery.footer", part: "templateGallery.part" } as const;
  return (
    <div className={`template-sketch${mobile ? " is-phone" : ""}`} role="group"
      aria-label={text("templateGallery.sketch")}>
      {sketch.regions.map((region, index) => (
        region === "main" ? (
          <div key={index} className="template-sketch-body" data-sidebar={sketch.sidebar?.side}>
            <div className="template-sketch-content" data-width={sketch.width === "wide" ? "wide" : "constrained"}>
              {sketch.hasTitle && <span className="template-sketch-page-title">{text("templateGallery.pageTitle")}</span>}
              <span>{text(label.main)}</span>
              <span className="template-sketch-lines" aria-hidden="true"><i /><i /><i /></span>
            </div>
            {!!sketch.sidebar && <div className="template-sketch-sidebar">
              {text("templateGallery.sidebar")}
              {sketch.sidebar.width && <small>{sketch.sidebar.width}</small>}
            </div>}
          </div>
        ) : <div className={`template-sketch-${region}`} key={index}>{text(label[region])}</div>
      ))}
      {!sketch.regions.length && <p>{text("templateGallery.noRegions")}</p>}
    </div>
  );
}

export function TemplateGallery({ choices, parts, pageName, onApply, onBack, renderPreview }: {
  choices: TemplateGalleryChoice[];
  parts?: Part[] | null;
  pageName?: string;
  onApply: (choiceId: string) => void;
  onBack?: () => void;
  renderPreview?: (choice: TemplateGalleryChoice, viewport: "desktop" | "mobile") => ReactNode;
}) {
  const { text } = useText();
  const id = useId();
  const [selection, setSelection] = useState<string>();
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [failedImage, setFailedImage] = useState<string>();
  const [wantActual, setWantActual] = useState(false);
  const actual = Boolean(wantActual && renderPreview);
  const active = choices.find((choice) => choice.id === selection) ?? choices.find((choice) => choice.current) ??
    choices.find((choice) => choice.suggested) ?? choices[0];
  const asset = device === "mobile" ? active?.mobileImage : active?.image;
  const image = asset && asset !== failedImage ? asset : undefined;
  const sketch = active && templateSketch(active.template, parts);
  return (
    <section className="template-gallery" aria-label={text("templateGallery.title")}>
      <header className="template-gallery-heading">
        {onBack && (
          <button className="template-gallery-back" type="button" onClick={onBack}>
            <Icon name="back" size={14} /> {text("templateGallery.back")}
          </button>
        )}
        <p>{text("templateGallery.hint")}</p>
      </header>
      {!active ? (
        <p className="template-gallery-empty">{text("templateGallery.empty")}</p>
      ) : <div className="template-gallery-workspace">
        <fieldset className="template-gallery-choices">
          <legend>{text("templateGallery.choose")}</legend>
          {([true, false] as const).map((suggested) => {
            const group = choices.filter((choice) => Boolean(choice.suggested) === suggested);
            return group.length > 0 && (
              <div key={String(suggested)} className="template-gallery-choice-group">
                <p>{text(suggested ? "templateGallery.suggested" : "templateGallery.existing")}</p>
                {group.map((choice) => (
                  <label key={choice.id} className="template-gallery-choice">
                    <input type="radio" name={id} value={choice.id} checked={active.id === choice.id}
                      onChange={() => setSelection(choice.id)} />
                    <span><strong><bdi>{choice.name}</bdi></strong>
                      {choice.current && <small>{text("templateGallery.current")}</small>}
                    </span>
                  </label>
                ))}
              </div>
            );
          })}
        </fieldset>
        <div className="template-gallery-detail">
          <div className="template-gallery-detail-heading">
            <h3><bdi>{active.name}</bdi></h3>
            <div className="template-gallery-devices" role="group" aria-label={text("templateGallery.viewport")}>
              {(["desktop", "mobile"] as const).map((item) => (
                <button type="button" key={item} aria-pressed={device === item} onClick={() => setDevice(item)}>
                  <Icon name={item === "desktop" ? "desktop" : "phone"} size={14} />
                  {text(item === "desktop" ? "templateGallery.desktop" : "templateGallery.mobile")}
                </button>
              ))}
            </div>
          </div>
          {active.description && <p className="template-gallery-summary">{active.description}</p>}
          {renderPreview && <button className="template-gallery-preview-toggle" type="button" aria-expanded={actual}
            onClick={() => setWantActual((value) => !value)}>
            <Icon name={actual ? "back" : "live"} size={14} />
            {text(actual ? "templateGallery.backToSketch" : "templateGallery.showActual")}
          </button>}
          <figure className={`template-gallery-preview${actual ? " is-actual" : ""}`}>
            {actual ? (
              <div className="template-gallery-actual" role="region" aria-label={text("templateGallery.actualLabel", { name: active.name })}>
                {renderPreview?.(active, device)}
              </div>
            ) : image ? <img key={image} src={image} alt={text("templateGallery.previewAlt", { name: active.name })}
              onError={() => setFailedImage(image)} /> : sketch && <SketchPreview sketch={sketch} mobile={device === "mobile"} />}
            <figcaption>{text(actual ? "templateGallery.actualCaption" : image ? "templateGallery.rendered" : "templateGallery.sketchCaption")}</figcaption>
          </figure>
          <div className="template-gallery-apply">
            <p>{active.disabled || (pageName ? text("templateGallery.appliesTo", { page: pageName }) : text("templateGallery.selectPage"))}</p>
            <button className="primary" type="button" disabled={!pageName || !!active.disabled} onClick={() => onApply(active.id)}>
              {text("templateGallery.apply")}
            </button>
          </div>
        </div>
      </div>}
    </section>
  );
}
