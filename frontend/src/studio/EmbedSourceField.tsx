import { useEffect, useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { parseEmbedVideo, shownVideoSource } from "./embedVideo";

export function EmbedSourceField({ video, provider, onCommit }: {
  video: string; provider: string; onCommit: (video: string, provider: string) => void;
}) {
  const { text } = useText();
  const id = useId();
  const shown = shownVideoSource(video, provider);
  const [draft, setDraft] = useState(shown);
  const [invalid, setInvalid] = useState(false);
  useEffect(() => { setDraft(shown); setInvalid(false); }, [shown]);
  const commit = (value: string) => {
    if (!value.trim()) {
      setInvalid(false);
      if (video) onCommit("", provider);
      return;
    }
    const parsed = parseEmbedVideo(value, provider);
    if (!parsed) { setInvalid(true); return; }
    setInvalid(false);
    setDraft(shownVideoSource(parsed.id, parsed.provider));
    if (parsed.id !== video || parsed.provider !== provider) onCommit(parsed.id, parsed.provider);
  };
  return <div className="field compact">
    <label htmlFor={id}>{text("asset.embedLink")}</label>
    <input id={id} value={draft} type="text" inputMode="url"
      placeholder="https://…" aria-invalid={invalid} aria-describedby={`${id}-help`}
      onChange={(event) => { setDraft(event.target.value); setInvalid(false); }}
      onBlur={() => commit(draft)}
      onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); commit(draft); } }}
      onPaste={(event) => {
        const pasted = event.clipboardData.getData("text/plain");
        if (parseEmbedVideo(pasted, provider)) { event.preventDefault(); commit(pasted); }
      }} />
    <small id={`${id}-help`} className={invalid ? "error" : "muted"}>{text(invalid ? "asset.embedLinkInvalid" : "asset.embedLinkHint")}</small>
  </div>;
}
