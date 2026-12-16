import { useText } from "../i18n/InterfaceLanguage";
import { addPricingFeature, maxFeatures, maxPricingText, removePricingFeature, reorder, type PricingComparison, type PricingPlan } from "./pricingComparison";

export default function PricingComparisonFields({ pricing, count, french, onChange }: {
  pricing: PricingComparison; count: number; french: boolean; onChange: (value: PricingComparison) => void;
}) {
  const { text } = useText();
  const plans = pricing.plans.slice(0, count);
  const changePlan = (id: string, props: Partial<PricingPlan>) => onChange({
    ...pricing, plans: pricing.plans.map(plan => plan.id === id ? { ...plan, ...props } : plan),
  });
  return <details className="section-pricing-edit" open>
    <summary>{text("sections.pricingEdit")}</summary>
    <div className="section-pricing-basics">
      <label className="section-library-category">{text("sections.pricingCaption")}
        <input maxLength={maxPricingText} value={pricing.caption} onChange={e => onChange({ ...pricing, caption: e.target.value })} />
      </label>
      <label className="section-library-category">{text("sections.pricingHighlight")}
        <select value={plans.some(p => p.id === pricing.featuredPlan) ? pricing.featuredPlan : ""} onChange={e => onChange({ ...pricing, featuredPlan: e.target.value || undefined })}>
          <option value="">{text("sections.pricingNoHighlight")}</option>
          {plans.map(plan => <option key={plan.id} value={plan.id}>{plan.name || text("sections.pricingUnnamed")}</option>)}
        </select>
      </label>
    </div>
    <fieldset className="section-pricing-group">
      <legend>{text("sections.pricingFeatures")}</legend>
      {pricing.features.map((feature, i) => <div className="section-pricing-feature" key={feature.id}>
        <label className="section-library-category">{text("sections.pricingFeature", { number: String(i + 1) })}
          <input maxLength={maxPricingText} value={feature.name} onChange={e => onChange({ ...pricing,
            features: pricing.features.map(f => f.id === feature.id ? { ...f, name: e.target.value } : f),
          })} />
        </label>
        <div className="section-pricing-move">
          <button type="button" disabled={i === 0} aria-label={text("sections.pricingMoveFeatureUp", { number: String(i + 1) })} onClick={() => onChange({ ...pricing, features: reorder(pricing.features, i, -1) })}>↑</button>
          <button type="button" disabled={i === pricing.features.length - 1} aria-label={text("sections.pricingMoveFeatureDown", { number: String(i + 1) })} onClick={() => onChange({ ...pricing, features: reorder(pricing.features, i, 1) })}>↓</button>
          <button type="button" disabled={pricing.features.length === 1} aria-label={text("sections.pricingRemoveFeature", { number: String(i + 1) })} onClick={() => onChange(removePricingFeature(pricing, feature.id))}>×</button>
        </div>
      </div>)}
      <button type="button" disabled={pricing.features.length >= maxFeatures} onClick={() => onChange(addPricingFeature(pricing, french))}>{text("sections.pricingAddFeature")}</button>
    </fieldset>
    <div className="section-pricing-plans">
      {plans.map((plan, i) => <fieldset className="section-pricing-group" key={plan.id}>
        <legend>{text("sections.pricingPlan", { number: String(i + 1) })}</legend>
        <div className="section-pricing-move">
          <button type="button" disabled={i === 0} aria-label={text("sections.pricingMovePlanUp", { number: String(i + 1) })} onClick={() => onChange({ ...pricing, plans: reorder(pricing.plans, i, -1) })}>↑</button>
          <button type="button" disabled={i === count - 1} aria-label={text("sections.pricingMovePlanDown", { number: String(i + 1) })} onClick={() => onChange({ ...pricing, plans: reorder(pricing.plans, i, 1) })}>↓</button>
        </div>
        {(["name", "monthly", "yearly"] as const).map(key => <label key={key} className="section-library-category">
          {text(`sections.pricingField.${key}`)}
          <input maxLength={maxPricingText} value={plan[key]} onChange={e => changePlan(plan.id, { [key]: e.target.value })} />
        </label>)}
        {pricing.features.map((feature, index) => <label className="section-pricing-check" key={feature.id}>
          <input type="checkbox" checked={plan.includes.includes(feature.id)} onChange={e => changePlan(plan.id, {
            includes: e.target.checked ? [...plan.includes, feature.id] : plan.includes.filter(id => id !== feature.id),
          })} />
          <span>{feature.name || text("sections.pricingFeature", { number: String(index + 1) })}</span>
        </label>)}
      </fieldset>)}
    </div>
    <label className="section-pricing-check">
      <input type="checkbox" checked={pricing.sample === false} onChange={e => onChange({ ...pricing, sample: !e.target.checked })} />
      <span>{text("sections.pricingApproved")}</span>
    </label>
  </details>;
}
