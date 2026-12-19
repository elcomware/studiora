import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "./icons";
import type { RichColour } from "./richtext";
import type { Doc } from "./doc";
import "./text-writing.css";

export type WritingValue = { text: string; rich: string; colours?: RichColour[] };
export type WriterEdit = (doc: Doc, path: string) => Doc | undefined;
export const inlineTextTypes = new Set(["heading", "paragraph", "list-item"]);
export type WritingCommand = "bold" | "italic" | "link";

export function WritingTools({ onCommand, onColour }: { onCommand: (command: WritingCommand) => void; onColour?: () => void }) {
  const { text } = useText();
  return (
    <div className="writing-tools" role="group" aria-label={text("writing.format")}>
      {(["bold", "italic", "link"] as const).map(command =>
        <button key={command} type="button" title={text(`writing.${command}`)} aria-label={text(`writing.${command}`)}
          onPointerDown={event => event.preventDefault()} onClick={() => onCommand(command)}>
          <Icon name={command} size={15} />
        </button>
      )}
      {onColour && <button type="button" title={text("rich.colours")} aria-label={text("rich.colours")}
        onPointerDown={event => event.preventDefault()} onClick={onColour}><Icon name="textColor" size={15} /></button>}
    </div>
  );
}
