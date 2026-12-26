import { useEffect, useState } from "react";
import { Desktop } from "../api";

type Extras = { panels: { id: string; name: Record<string, string>; version: string; place: string; styled: boolean }[]; permissions: string[] };
export type ExtraPanel = Extras["panels"][number];

const none: Extras = { panels: [], permissions: [] };
const askers = new Set<() => void>();

/** Asks again, after add-ons were added or removed. */
export const refreshAddOnExtras = () => askers.forEach((ask) => ask());

/** The screens and permissions of the add-ons in use. Without an answer the
 * Studio is the free one; known says that the answer is there. */
export function useAddOnExtras(): Extras & { known: boolean } {
  const [extras, setExtras] = useState({ ...none, known: false });
  useEffect(() => {
    let left = false;
    const ask = () => void Desktop.AddOnExtras().then(
      (found) => { if (!left) setExtras({ ...none, ...found, known: true } as Extras & { known: boolean }); },
      () => { if (!left) setExtras((was) => ({ ...was, known: true })); });
    ask();
    askers.add(ask);
    return () => { left = true; askers.delete(ask); };
  }, []);
  return extras;
}
