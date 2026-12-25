import { useRef } from "react";
import { RibbonTips } from "./RibbonTips";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon, type IconName } from "./icons";
import type { RichColour, RichCommand } from "./richtext";
import type { Doc } from "./doc";
import "./text-writing.css";

export type WritingValue = { text: string; rich: string; colours?: RichColour[] };
export type WriterEdit = (doc: Doc, path: string) => Doc | undefined;
export const inlineTextTypes = new Set(["heading", "paragraph", "list-item"]);

type Tool = [command: RichCommand, icon: IconName, caption: string];
const everyday: Tool[][] = [
  [["bold", "bold", "Bold"], ["italic", "italic", "Italic"], ["underline", "underline", "Underline"], ["strike", "strike", "Strike"]],
  [["link", "link", "Link"], ["colour", "textColor", "Colour of words"], ["highlight", "highlight", "Highlight"], ["words", "font", "Font of words"]],
];
const history: Tool[] = [["undo", "undo", "Undo"], ["redo", "redo", "Redo"]];
const further: Tool[][] = [
  [["subscript", "subscript", "Subscript"], ["superscript", "superscript", "Superscript"], ["code", "code", "Code"], ["line-break", "lineBreak", "Line break"]],
];

export function WritingTools({ onCommand, onExpand, formats = "", all }: {
  onCommand: (command: RichCommand) => void;
  // The formats at the caret, separated by spaces.
  formats?: string;
  all?: boolean;
  onExpand?: () => void;
}) {
  const { text, caption } = useText();
  const toolbar = useRef<HTMLDivElement>(null);
  const on = formats.split(" ");
  return (
    <div ref={toolbar} className="writing-tools" role="group" aria-label={text("writing.format")}>
      <RibbonTips root={toolbar} reset="" />
      {[...(all ? [history] : []), ...everyday, ...(all ? further : [])].map((group, index) => <span key={index} className="writing-group">
        {group.map(([command, icon, label]) => {
          const name = command === "colour" ? text("rich.colours") : caption(label);
          return <button key={command} type="button" data-ribbon-tip={name} aria-label={name} data-on={on.includes(command) || undefined}
            aria-pressed={["colour", "words", "link", "line-break", "undo", "redo"].includes(command) ? undefined : on.includes(command)}
            onPointerDown={event => event.preventDefault()} onClick={() => onCommand(command)}>
            <Icon name={icon} size={15} />
          </button>;
        })}
      </span>)}
      {onExpand && <span className="writing-group"><button type="button" data-ribbon-tip={text("writing.expand")} aria-label={text("writing.expand")}
        onClick={onExpand}><Icon name="expandText" size={15} /></button></span>}
    </div>
  );
}
