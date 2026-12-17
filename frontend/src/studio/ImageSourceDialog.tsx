import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { ImageField, isMediaWebAddress, useAssetsContext } from "./assets";
import { ToolDialog } from "./ToolDialog";

export function ImageSourceDialog({ onClose, onInsert }: {
  onClose: () => void;
  onInsert: (source: string) => boolean;
}) {
  const { text } = useText();
  const field = useId();
  const assets = useAssetsContext();
  const [source, setSource] = useState("");
  const [insertFailed, setInsertFailed] = useState(false);
  const valid = isMediaWebAddress(source.trim()) ||
    assets?.list.some((file) => file.kind === "image" && source === `assets/${file.name}`);

  return <ToolDialog title={text("asset.addImage")} hint={text("asset.imageSourceHint")}
    icon="image" size="compact" focusId={field} onClose={onClose} actions={
      <>
        <button type="button" onClick={() => setInsertFailed(!onInsert(""))}>{text("asset.addPlaceholder")}</button>
        <button type="submit" form={`${field}-form`} disabled={!valid}>{text("asset.confirmImage")}</button>
      </>
    }>
    <form className="field compact" id={`${field}-form`} onSubmit={(event) => {
      event.preventDefault();
      if (valid) setInsertFailed(!onInsert(source.trim()));
    }}>
      <label htmlFor={field}>{text("asset.imageSource")}</label>
      <ImageField id={field} value={source} onChange={setSource} showUploadError />
      {source !== "" && !valid && <small className="muted">{text("asset.addressHint")}</small>}
      {insertFailed && <p role="alert">{text("studio.noPageToInsert")}</p>}
    </form>
  </ToolDialog>;
}

export default ImageSourceDialog;
