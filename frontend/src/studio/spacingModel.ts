// Spacing is CSS box geometry; the "x" and "y" shortcuts edit opposite
// physical sides, just like px/py and mx/my. They are not Tailwind classes.
export const spacingFacets = ["X", "Y", "Top", "Right", "Bottom", "Left"] as const;
type Axis = "X" | "Y";
type Edge = Exclude<(typeof spacingFacets)[number], Axis>;
const edgeOrder = ["Top", "Right", "Bottom", "Left"] as const;
const axes = { X: ["Left", "Right"], Y: ["Top", "Bottom"] } as const;
const family = /^(padding|margin)(X|Y|Top|Right|Bottom|Left)$/;

export function boxParts(value: string): string[] {
  const [top, right = top, bottom = top, left = right] = value.trim().split(/\s+/);
  return [top, right, bottom, left];
}

function scoped(props: Record<string, string | undefined>, key: string, device: string) {
  return props[device ? `${key}@${device}` : key];
}

function edgeValue(props: Record<string, string | undefined>, box: string, edge: Edge, devices: readonly string[]) {
  const axis = edge === "Left" || edge === "Right" ? "X" : "Y";
  for (const device of devices) {
    const specific = scoped(props, box + edge, device) || scoped(props, box + axis, device);
    if (specific) return specific;
    const shorthand = scoped(props, box, device);
    if (shorthand) return boxParts(shorthand)[edgeOrder.indexOf(edge)];
  }
  return "";
}

export function inheritedSpacing(props: Record<string, string | undefined>, key: string, device: string): string | undefined {
  const m = family.exec(key);
  if (!m) return undefined;
  const [, box, facet] = m;
  const axesList = axes[facet as Axis];
  // The current tier’s shorthand applies too. A side can also inherit its
  // current axis, but an axis's placeholder ignores side-specific values
  // from the current tier (those explicit sides keep their own values).
  const other = device === "desktop" ? ["tablet", ""] : device ? [""] : [];
  if (!axesList) {
    const edge = facet as Edge;
    const axis = edge === "Left" || edge === "Right" ? "X" : "Y";
    const current = scoped(props, box + axis, device);
    if (current) return current;
    const shorthand = scoped(props, box, device);
    if (shorthand) return boxParts(shorthand)[edgeOrder.indexOf(edge)];
    return edgeValue(props, box, edge, other);
  }
  const shorthand = scoped(props, box, device);
  const values = axesList.map(edge => shorthand ? boxParts(shorthand)[edgeOrder.indexOf(edge)] : edgeValue(props, box, edge, other));
  return values[0] === values[1] ? values[0] : "";
}

export function spacingOverrides(props: Record<string, string | undefined>, key: string, device: string): boolean {
  const m = /^(padding|margin)(X|Y|Top|Right|Bottom|Left)?$/.exec(key);
  if (!m) return false;
  const [, box, facet] = m;
  if (!facet) return !!scoped(props, box, device) || spacingFacets.some(side => !!scoped(props, box + side, device));
  const sides = axes[facet as Axis] ?? [facet as Edge];
  return sides.some(edge => !!edgeValue(props, box, edge, [device]));
}

export function usesItemMargin(props?: Record<string, string | undefined> | null): boolean {
  return !!props && Object.keys(props).some(k => /^margin(?:X|Y|Top|Right|Bottom|Left)(?:@|$)/.test(k) && !!props[k]);
}
