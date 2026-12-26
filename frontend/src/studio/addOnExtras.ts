import { useEffect, useState } from "react";
import { Desktop } from "../api";

type Extras = { panels: { id: string; name: Record<string, string>; version: string; place: string; styled: boolean }[]; permissions: string[] };
export type ExtraPanel = Extras["panels"][number];

const none: Extras = { panels: [], permissions: [] };

/** The screens and permissions of the add-ons in use. Without an answer the
 * Studio is the free one. */
export function useAddOnExtras(): Extras {
  const [extras, setExtras] = useState(none);
  useEffect(() => {
    let left = false;
    void Desktop.AddOnExtras().then((found) => { if (!left) setExtras({ ...none, ...found } as Extras); }, () => undefined);
    return () => { left = true; };
  }, []);
  return extras;
}
