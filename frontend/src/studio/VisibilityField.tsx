import { useText } from "../i18n/InterfaceLanguage";
import { hiddenOn, hiddenProps, styleKey, type Device } from "./styles";

// The ribbon's "Show or hide" goes to the size being edited, as for any style.
const styleId = (device: Device) => `st-${styleKey("hidden", device)}`;
const sizes = [["mobile", "studio.device.mobile"], ["tablet", "studio.device.tablet"], ["desktop", "studio.device.desktop"]] as const;

// One switch per screen size, whichever size the other settings are for.
export function VisibilityField({ values, device, onChange }: {
  device: Device;
  values: Record<string, string | undefined>; onChange: (props: Record<string, string>) => void;
}) {
  const { text, locale } = useText();
  const hide = hiddenOn(values);
  return <div className="field compact" role="group" aria-label={locale === "fr" ? "Afficher sur" : "Show on"}>
    <span>{locale === "fr" ? "Afficher sur" : "Show on"}</span>
    <div className="visibility-sizes">
      {sizes.map(([size, label]) => <label key={size}>
        <input type="checkbox" id={size === (device || "mobile") ? styleId(device) : undefined} checked={!hide[size]}
          onChange={event => onChange(hiddenProps({ ...hide, [size]: !event.target.checked }))} /> {text(label)}
      </label>)}
    </div>
  </div>;
}
