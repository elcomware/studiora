import { useEffect, useState } from "react";
import AddOnsDialog from "../AddOnsDialog";
import { Desktop, type AddOnsState } from "../api";
import { refreshAddOnExtras } from "./addOnExtras";

/** The Add-ons screen over the Studio. What it adds is there when it closes. */
export default function PlansInStudio({ onClose }: { onClose: () => void }) {
  const [state, setState] = useState<AddOnsState | null>(null);
  useEffect(() => { void Desktop.AddOns().then(setState, onClose); }, [onClose]);
  return state && <AddOnsDialog state={state} onState={setState} onClose={() => { refreshAddOnExtras(); onClose(); }} />;
}
