// New-project inputs; target and starter choices are always resolved together.
export type Kind = "site" | "theme" | "plugin";

type TargetChoice = { id: string; status: string; kinds?: readonly string[] | null };
type StarterChoice = { id: string; kinds?: readonly string[] | null; targets?: readonly string[] | null };

export interface WizardState {
  kind: Kind;
  name: string;
  target: string;
  starterId: string;
  parentDir: string;
}

export const defaultStarter: Record<Kind, string> = { site: "blank", theme: "blank", plugin: "" };

export const initialWizard: WizardState = {
  kind: "site",
  name: "",
  target: "",
  starterId: "blank",
  parentDir: "",
};

export function projectChoices<T extends TargetChoice, S extends StarterChoice>(draft: WizardState,
  targets: readonly T[], starters: readonly S[]) {
  const forKind = targets.filter((target) => target.kinds?.includes(draft.kind));
  const available = forKind.filter((target) => target.status === "available");
  const target = available.find((item) => item.id === draft.target) ?? available[0];
  const fitting = target ? starters.filter((starter) => starter.kinds?.includes(draft.kind) &&
    (!starter.targets?.length || starter.targets.includes(target.id))) : [];
  const starter = fitting.find((item) => item.id === draft.starterId) ??
    fitting.find((item) => item.id === defaultStarter[draft.kind]) ?? fitting[0];
  return { forKind, fitting, target, starter };
}

export function canCreateProject(draft: WizardState): boolean {
  const name = draft.name.trim();
  return name.length > 0 && name.length <= 80 && !!(draft.parentDir.trim() && draft.target && draft.starterId);
}

// Most people keep their projects together, so the folder that holds the last
// one is the first suggestion. Empty when there is nothing above it.
export function folderOf(dir = ""): string {
  return /^(.*[^\\/:])[\\/]+[^\\/]+[\\/]*$/.exec(dir)?.[1] ?? "";
}
