import { useRef } from "react";
import { RibbonTips } from "./RibbonTips";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "./icons";
import type { RichColour } from "./richtext";
import type { Doc } from "./doc";
import "./text-writing.css";

export type WritingValue = { text: string; rich: string; colours?: RichColour[] };
export type WriterEdit = (doc: Doc, path: string) => Doc | undefined;
export const inlineTextTypes = new Set(["heading", "paragraph", "list-item"]);
export type WritingCommand = "bold" | "italic" | "link";

export function WritingTools({ onCommand, onColour, onWords }: { onCommand: (command: WritingCommand) => void; onColour?: () => void; onWords?: () => void }) {
  const { text, caption } = useText();
  const toolbar = useRef<HTMLDivElement>(null);
  return (
    <div ref={toolbar} className="writing-tools" role="group" aria-label={text("writing.format")}>
      <RibbonTips root={toolbar} reset="" />
      {(["bold", "italic", "link"] as const).map(command =>
        <button key={command} type="button" data-ribbon-tip={text(`writing.${command}`)} aria-label={text(`writing.${command}`)}
          onPointerDown={event => event.preventDefault()} onClick={() => onCommand(command)}>
          <Icon name={command} size={15} />
        </button>
      )}
      {onColour && <button type="button" data-ribbon-tip={text("rich.colours")} aria-label={text("rich.colours")}
        onPointerDown={event => event.preventDefault()} onClick={onColour}><Icon name="textColor" size={15} /></button>}
      {onWords && <button type="button" data-ribbon-tip={caption("Font of words")} aria-label={caption("Font of words")}
        onPointerDown={event => event.preventDefault()} onClick={onWords}><Icon name="font" size={15} /></button>}
    </div>
  );
}
