import { useEffect, useState } from "react";
import { Desktop, type Workspace } from "../api";

type Extras = { panels: { id: string; name: Record<string, string>; version: string; place: string; styled: boolean; targets?: string[]; kinds?: string[] }[]; permissions: string[] };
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

/** Selling what a project builds, an add-on of its own (docs/contracts). */
export const sellingProduct = "freemius";

/** The screens that set an add-on up for this project. */
export const projectPanels = (panels: ExtraPanel[], { manifest, targets }: Workspace) => panels.filter((panel) => panel.place === "project" &&
  (!panel.kinds?.length || panel.kinds.includes(manifest.kind)) &&
  (!panel.targets?.length || !!targets?.some((target) => target.usable && panel.targets!.includes(target.id))));
