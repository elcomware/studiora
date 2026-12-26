import { useEffect, useMemo, useState } from "react";
import { useAddOnExtras, type ExtraPanel } from "./addOnExtras";
import { primaryLanguage, type DNode, type Doc } from "./doc";
import { heroDestination, heroSecondaryDestinations, type HeroExtras } from "./heroDestinations";
import type { IconName } from "./icons";
import type { HeroComposition, SectionCategory, SectionFrame } from "./sectionModel";

// The finished designs come from an add-on: this app holds the galleries that
// offer them and every tool to change them, not the designs (docs/contracts).
// What they insert is ordinary elements, so a project never needs the add-on.

/** The add-on's product, as plans name it. */
export const designProduct = "sections";

export const freeSections = ["hero", "image-text", "cards", "faq", "contact", "cta"] as const satisfies readonly SectionCategory[];
export type PaidSection = Exclude<SectionCategory, typeof freeSections[number]>;
export const isPaidSection = (category: SectionCategory): category is PaidSection => !(freeSections as readonly string[]).includes(category);

type Words = { en: string; fr: string };

/** The small parts a section is made of. */
export type SectionPieces = {
  group: (props: Record<string, string>, children: DNode[]) => DNode;
  heading: (text: string, level: string) => DNode;
  /** Marked as sample text until someone changes it. */
  paragraph: (text: string) => DNode;
  photo: () => DNode;
  grid: (entries: DNode[]) => DNode;
  logo: DNode | undefined;
};
export type SectionDraft = { title: string; introduction: string; body: DNode[]; before?: DNode[] };

export type HeroPattern = {
  id: string; name: Words; hint: Words; icon: IconName;
  /** The drawing in the gallery, a class "is-<look>". */
  look: string;
  /** Files to add to the project, by name; the first one is the picture in the gallery. */
  files: { key: string; url: string; name: string; type: string }[];
  make: (doc: Doc, pageId: string, files: Record<string, string>, extras: HeroExtras) => DNode;
};

export type PageKitPiece = { frame: SectionFrame } & (
  | { id: SectionCategory; composition?: HeroComposition }
  | { id: string; name: Words; make: (french: boolean) => DNode });
export type PageKit = { id: string; name: Words; hint?: Words; pieces: PageKitPiece[] };

export type DesignPack = {
  sections: Record<PaidSection, (french: boolean, pieces: SectionPieces) => SectionDraft>;
  heroes: HeroPattern[];
  kits: PageKit[];
};

export const designHost = {
  contract: 1, heroDestination, heroSecondaryDestinations,
  isFrench: (doc: Doc, pageId: string) => isFrenchPage(doc, pageId),
};
export type DesignHost = typeof designHost;

export function isFrenchPage(doc: Doc, pageId: string) {
  const page = doc.pages?.find((item) => item.id === pageId);
  return (page?.language || primaryLanguage(doc)).toLowerCase().split("-")[0] === "fr";
}

export type Designs = { state: "asking" | "locked" | "loading" | "failed" } | { state: "ready"; pack: DesignPack };

const made = new Map<string, Promise<DesignPack>>();
function load(panel: ExtraPanel) {
  const address = `/add-on/${panel.id}/${panel.version}/ui.js`;
  let pack = made.get(address);
  if (!pack) {
    pack = import(/* @vite-ignore */ address).then((module) => module.default(designHost) as DesignPack);
    made.set(address, pack);
    // What failed may work the next time.
    pack.catch(() => made.delete(address));
  }
  return pack;
}

/** The finished designs on this computer. */
export function useDesigns(): Designs {
  const { known, panels } = useAddOnExtras();
  const panel = panels.find((item) => item.place === "sections");
  const address = panel && `${panel.id}/${panel.version}`;
  const [loaded, setLoaded] = useState<{ address: string; pack: DesignPack | null } | null>(null);
  useEffect(() => {
    if (!panel || !address) return;
    let left = false;
    load(panel).then((pack) => { if (!left) setLoaded({ address, pack }); }, () => { if (!left) setLoaded({ address, pack: null }); });
    return () => { left = true; };
    // The address says all that matters about the panel.
  }, [address]); // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo((): Designs => {
    if (!known) return { state: "asking" };
    if (!address) return { state: "locked" };
    if (loaded?.address !== address) return { state: "loading" };
    return loaded.pack ? { state: "ready", pack: loaded.pack } : { state: "failed" };
  }, [known, address, loaded]);
}
