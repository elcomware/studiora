// New Project wizard state. Pure, so the flow is unit-tested without a DOM:
// What -> Name -> CMS -> Starter -> Folder -> Create.
//
// The CMS chosen here is the project's home target: its live preview and
// default export. Site and theme designs can still be exported to any other
// available CMS later; plugins stay with their CMS.

export type Step = "kind" | "name" | "target" | "starter" | "folder";
export const steps: Step[] = ["kind", "name", "target", "starter", "folder"];

export type Kind = "site" | "theme" | "plugin";

// Default starter per kind; the starter step lists the rest.
export const defaultStarter: Record<Kind, string> = { site: "blank", theme: "blank", plugin: "wp-block-plugin" };

export interface WizardState {
  step: Step;
  kind: Kind;
  name: string;
  target: string;
  starterId: string;
  parentDir: string;
}

export type WizardAction =
  | { type: "setKind"; kind: Kind }
  | { type: "setName"; name: string }
  | { type: "setTarget"; target: string }
  | { type: "setStarter"; starterId: string }
  | { type: "setFolder"; parentDir: string }
  | { type: "next" }
  | { type: "back" }
  | { type: "reset" };

export const initialWizard: WizardState = {
  step: "kind",
  kind: "site",
  name: "",
  target: "wordpress",
  starterId: "blank",
  parentDir: "",
};

// canAdvance says whether the current step is complete. The server validates
// again on create; this only keeps the Next button honest.
export function canAdvance(s: WizardState): boolean {
  switch (s.step) {
    case "kind":
      return true;
    case "name":
      return s.name.trim().length > 0 && s.name.trim().length <= 80;
    case "target":
      // The step only offers available targets; this guards the empty case.
      return s.target !== "";
    case "starter":
      return s.starterId !== "";
    case "folder":
      return s.parentDir !== "";
  }
}

export function wizardReducer(s: WizardState, a: WizardAction): WizardState {
  const i = steps.indexOf(s.step);
  switch (a.type) {
    case "setKind":
      // Changing what you build resets the starter: a theme starter cannot
      // begin a plugin and the other way round.
      return a.kind === s.kind ? s : { ...s, kind: a.kind, starterId: defaultStarter[a.kind] };
    case "setName":
      return { ...s, name: a.name };
    case "setTarget":
      return { ...s, target: a.target };
    case "setStarter":
      return { ...s, starterId: a.starterId };
    case "setFolder":
      return { ...s, parentDir: a.parentDir };
    case "next":
      return canAdvance(s) && i < steps.length - 1 ? { ...s, step: steps[i + 1] } : s;
    case "back":
      return i > 0 ? { ...s, step: steps[i - 1] } : s;
    case "reset":
      return initialWizard;
  }
}
