// The app's only door to Go. Components import from here, never from
// bindings/ directly, so a binding change touches one file.
import * as Desktop from "../bindings/studiora/internal/presentation/desktop/api";
import type { Document as BindingDocument } from "../bindings/studiora/internal/domain/design/models";
import type { Doc } from "./studio/doc";

export { Desktop };
export type { KindOption, LiveCheck, SaveOutcome } from "../bindings/studiora/internal/presentation/desktop/models";
export type { StarterInfo, RecentEntry, Site, TargetInfo } from "../bindings/studiora/internal/ports/models";
export type { Summary } from "../bindings/studiora/internal/application/projects/models";
export type { Workspace, TargetChoice, ExportResult, Asset, DownloadFile } from "../bindings/studiora/internal/application/studio/models";
export type { AddOnOffer, AddOnPlan } from "../bindings/studiora/internal/ports/models";
export type { State as AddOnsState } from "../bindings/studiora/internal/application/activation/models";
export type { Artifact } from "../bindings/studiora/internal/domain/export/models";
export type { Issue } from "../bindings/studiora/internal/domain/design/models";

// The design crosses the boundary as plain JSON; Studio works on its own
// structural type (studio/doc.ts) instead of the generated enums.
export const toDoc = (d: BindingDocument | null | undefined): Doc | null => (d ? (d as unknown as Doc) : null);
export const fromDoc = (d: Doc): BindingDocument => d as unknown as BindingDocument;

// errorMessage turns a rejected binding call into text for the user.
export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  if (err && typeof err === "object" && "message" in err) return String((err as { message: unknown }).message);
  return "Something went wrong.";
}
