import { createContext, useContext } from "react";
import type { AddOnOffer, StarterInfo } from "../api";
import { Icon } from "../studio/icons";
import { planName, plansWith } from "../studio/planWords";

/** What the screens need to show starters that have yet to be bought. */
export type PaidStarters = {
  /** Changes when the list of starters may have. */
  version: string;
  offer?: AddOnOffer;
  /** Says beside the element which plans open the starter. */
  show: (starter: StarterInfo, element: HTMLElement) => void;
};
export const PaidStartersContext = createContext<PaidStarters>({ version: "", show: () => {} });
export const usePaidStarters = () => useContext(PaidStartersContext);

/** The smallest plan that opens a starter, on its picture. Nothing for one that is open. */
export function PlanBadge({ starter: { product } }: { starter: StarterInfo }) {
  const { offer } = usePaidStarters();
  if (!product) return null;
  const plan = plansWith(offer, product).whole[0];
  return <span className="plan-badge"><Icon name="lock" size={11} />{plan ? planName(plan) : "Premium"}</span>;
}
