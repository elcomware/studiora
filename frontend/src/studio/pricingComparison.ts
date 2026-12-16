import { primaryLanguage, type Doc } from "./doc";

export type PricingPlan = { id: string; name: string; monthly: string; yearly: string; includes: string[] };
export type PricingFeature = { id: string; name: string };
export type PricingComparison = {
  caption: string; featureLabel: string; billingLabel: string; monthlyLabel: string; yearlyLabel: string;
  featuredLabel: string; yesLabel: string; noLabel: string; unsetLabel: string;
  featuredPlan?: string; sample?: boolean; plans: PricingPlan[]; features: PricingFeature[];
};
export const planCounts = [2, 3, 4, 5] as const;
export const maxFeatures = 24;
export const maxPricingText = 120;

export function pricingIsFrench(doc: Doc, pageId: string) {
  return (doc.pages?.find(p => p.id === pageId)?.language || primaryLanguage(doc)).toLowerCase().split("-")[0] === "fr";
}

function seedPlan(index: number, french: boolean): PricingPlan {
  return { id: `plan-${index}`, name: `${french ? "Offre" : "Plan"} ${index}`, monthly: "", yearly: "", includes: [] };
}

export function samplePricing(doc: Doc, pageId: string): PricingComparison {
  const fr = pricingIsFrench(doc, pageId);
  return {
    caption: fr ? "Comparer les offres" : "Compare plans",
    featureLabel: fr ? "Fonctionnalité" : "Feature",
    billingLabel: fr ? "Période de facturation" : "Billing period",
    monthlyLabel: fr ? "Mensuel" : "Monthly", yearlyLabel: fr ? "Annuel" : "Yearly",
    featuredLabel: fr ? "Recommandé" : "Recommended",
    yesLabel: fr ? "Inclus" : "Included", noLabel: fr ? "Non inclus" : "Not included",
    unsetLabel: fr ? "Non précisé" : "Not specified", sample: true,
    plans: [seedPlan(1, fr), seedPlan(2, fr)],
    features: [{ id: "feature-1", name: fr ? "Fonctionnalité commune" : "Shared feature" }],
  };
}

export function resizePlans(pricing: PricingComparison, count: number, french: boolean): PricingComparison {
  if (!planCounts.some(n => n === count)) return pricing;
  if (pricing.plans.length >= count) return pricing;
  const plans = [...pricing.plans];
  for (let i = 1; plans.length < count; i++) {
    if (!plans.some(p => p.id === `plan-${i}`)) plans.push(seedPlan(i, french));
  }
  return { ...pricing, plans };
}

export function activePricing(pricing: PricingComparison, count: number): PricingComparison {
  const plans = pricing.plans.slice(0, count);
  return { ...pricing, plans, featuredPlan: plans.some(p => p.id === pricing.featuredPlan) ? pricing.featuredPlan : undefined };
}

export function reorder<T>(items: readonly T[], index: number, by: number): T[] {
  const result = [...items], next = index + by;
  if (index >= 0 && index < result.length && next >= 0 && next < result.length) {
    [result[index], result[next]] = [result[next], result[index]];
  }
  return result;
}

export function addPricingFeature(pricing: PricingComparison, french: boolean): PricingComparison {
  if (pricing.features.length >= maxFeatures) return pricing;
  let id = 1;
  while (pricing.features.some(f => f.id === `feature-${id}`)) id++;
  return { ...pricing, features: [...pricing.features, {
    id: `feature-${id}`, name: `${french ? "Fonctionnalité" : "Feature"} ${id}`,
  }] };
}

export function removePricingFeature(pricing: PricingComparison, id: string): PricingComparison {
  if (pricing.features.length <= 1) return pricing;
  return {
    ...pricing,
    features: pricing.features.filter(feature => feature.id !== id),
    plans: pricing.plans.map(plan => ({ ...plan, includes: plan.includes.filter(feature => feature !== id) })),
  };
}

export function validPricing(p: PricingComparison): boolean {
  const validText = (v: unknown, required = true): v is string =>
    typeof v === "string" && (!required || !!v.trim()) &&
    [...v].length <= maxPricingText && !/[\p{Cc}]/u.test(v);
  if (!Array.isArray(p.plans) || !planCounts.some(n => p.plans.length === n) ||
    !Array.isArray(p.features) || p.features.length < 1 || p.features.length > maxFeatures) return false;
  if (![p.caption, p.featureLabel, p.billingLabel, p.monthlyLabel, p.yearlyLabel,
    p.featuredLabel, p.yesLabel, p.noLabel, p.unsetLabel].every(v => validText(v)) ||
    p.monthlyLabel === p.yearlyLabel || p.yesLabel === p.noLabel) return false;
  const id = /^[a-z0-9][a-z0-9-]{0,35}$/;
  if (!p.features.every(f => f && id.test(f.id) && validText(f.name)) ||
    !p.plans.every(plan => plan && id.test(plan.id) && validText(plan.name) &&
      validText(plan.monthly, false) && validText(plan.yearly, false) && Array.isArray(plan.includes))) return false;
  const features = new Set(p.features.map(f => f.id)), plans = new Set(p.plans.map(plan => plan.id));
  return features.size === p.features.length && plans.size === p.plans.length &&
    (p.featuredPlan === undefined || p.featuredPlan === "" || plans.has(p.featuredPlan)) &&
    p.plans.every(plan => new Set(plan.includes).size === plan.includes.length &&
      plan.includes.every(f => features.has(f)));
}

export function readPricing(raw?: string): PricingComparison | undefined {
  if (!raw) return;
  try {
    const value = JSON.parse(raw) as PricingComparison | null;
    if (value && validPricing(value)) return value;
  } catch {
    // Validation of persisted project data also runs on the Go side.
  }
}
