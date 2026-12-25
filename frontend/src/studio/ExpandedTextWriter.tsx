import { useId, useRef, useState, type CSSProperties } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { RichText, richCommand, type RichColour } from "./richtext";
import { ToolDialog } from "./ToolDialog";
import { useNativeWriterCheckpoint } from "./useNativeWriterCheckpoint";
import { setProp, type DNode } from "./doc";
import { WritingTools, type WriterEdit, type WritingValue } from "./TextWriting";
import { PrecisionColour } from "./PrecisionColour";
import { precisePaletteEntry } from "./customColour";

export function ExpandedTextWriter(props: {
  value: WritingValue;
  journalScope?: readonly [string | undefined, {path: string; node: DNode; base: {revision: number}}];
  colours: RichColour[];
  fonts?: RichColour[];
  sizes?: RichColour[];
  required: boolean;
  // The font the site gives this text, and whether it is a heading.
  face?: string;
  heading?: boolean;
  closeBlocked?: boolean;
  closeNotice?: string;
  onDraftChange?: (value: WritingValue, write: WriterEdit) => void;
  onApply: (write: WriterEdit) => boolean;
  onClose: () => void;
}) {
  const { text, number, locale } = useText();
  const id = useId();
  const [draft, setDraft] = useState(props.value);
  const [formats, setFormats] = useState("");
  const words = draft.text.trim() ? draft.text.trim().split(/\s+/).length : 0;
  const staged = useRef<RichColour[]>([]);
  const updateDraft = (text: string, rich: string) => {
    const colours = staged.current.filter(c => rich.includes(`<span data-color="${c.slug}"`));
    staged.current = colours;
    const next = { text, rich, colours };
    setDraft(next);
    journal.edit(next);
    props.onDraftChange?.(next, writeDraft(next));
  };
  const [project, anchor] = props.journalScope ?? [];
  const journal = useNativeWriterCheckpoint(anchor ? { project, path: anchor.path, node: anchor.node, revision: anchor.base.revision } : undefined);
  const cancel = () => { journal.finish("cancel"); props.onClose(); };
  const invalid = props.required && !draft.text.trim();
  return (
    <ToolDialog title={text("writing.title")} hint={text("writing.hint")} icon="bold" size="writing"
      focusId={id} onClose={cancel}
      status={props.closeNotice || props.closeBlocked ? <span role="alert">{props.closeNotice || text("writing.applyBeforeClosing")}</span> :
        invalid ? <span role="status">{text("writing.textRequired")}</span> :
        journal.kept ? <span role="status" data-private-writer-status>{locale === "fr" ? "Copie privée conservée sur cet ordinateur" : "Private copy kept on this computer"}</span> : undefined}
      actions={<>
        <button type="button" onClick={cancel}>{text("common.cancel")}</button>
        <button type="button" className="primary" disabled={invalid} onClick={() => { if (props.onApply(writeDraft(draft))) journal.finish("apply"); }}>{text("writing.apply")}</button>
      </>}>
      <div className={`writing-expanded${props.heading ? " writing-heading" : ""}`} style={{ "--writing-face": props.face } as CSSProperties}>
        <WritingTools all formats={formats} onCommand={richCommand} />
        <RichText id={id} label={text("writing.text")} text={draft.text} rich={draft.rich}
          fonts={props.fonts} sizes={props.sizes} colours={[...props.colours, ...staged.current]} hideHelp onFormats={setFormats} onChange={updateDraft}
          colourPicker={apply => <PrecisionColour label={text("rich.colours")} usePalette keepFocusOnApply
            onApply={hex => {
              const picked = precisePaletteEntry([...props.colours, ...staged.current], hex);
              if (!picked || (picked.added && staged.current.length >= 64)) return;
              apply(picked.entry.slug, { value: hex, commit: (text, rich) => {
                if (picked.added) staged.current = [...staged.current, picked.entry];
                updateDraft(text, rich);
              } });
            }} />} />
        <p className="writing-count muted">{text("writing.words", { count: number.format(words) })}</p>
      </div>
    </ToolDialog>
  );
}

function writeDraft({ text, rich, colours }: WritingValue): WriterEdit {
  return (doc, path) => {
    const colors = [...(doc.tokens.colors ?? [])];
    for (const colour of colours ?? []) {
      const old = colors.find(c => c.slug === colour.slug);
      if (old && old.value !== colour.value) return undefined;
      if (!old) colors.push(colour);
    }
    const next = colours?.length ? { ...doc, tokens: { ...doc.tokens, colors } } : doc;
    return setProp(setProp(next, path, "text", text), path, "rich", rich);
  };
}

export default ExpandedTextWriter;
