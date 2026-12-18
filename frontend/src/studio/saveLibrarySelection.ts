import { Desktop, errorMessage } from "../api";
import { askText } from "../dialogs";
import type { useText } from "../i18n/InterfaceLanguage";
import { spec, type DNode } from "./doc";

export async function saveLibrarySelection(
  dir: string, node: DNode, text: ReturnType<typeof useText>["text"], message: (value: string) => void,
) {
  const name = await askText(text("studio.nameSection"), spec(node.type)?.label ?? text("studio.section"), text("studio.saveLibrary"));
  if (name === null) return;
  try {
    const item = await Desktop.SaveToLibrary(dir, name, node as never);
    message(text("studio.savedLibrary", { name: item.name }));
  } catch (e) {
    message(errorMessage(e));
  }
}
