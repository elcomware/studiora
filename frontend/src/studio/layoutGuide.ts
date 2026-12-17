export const guideLayouts = {
  desktop: { columns: 12, width: 1280, margin: 48 },
  tablet: { columns: 8, width: 820, margin: 32 },
  mobile: { columns: 4, width: 390, margin: 16 },
} as const;

export type LayoutGuideDevice = keyof typeof guideLayouts;
export type LayoutGuideMargins = Record<LayoutGuideDevice, number>;
export const layoutGuideDevices = Object.keys(guideLayouts) as LayoutGuideDevice[];

export function layoutGuidePreset(width: number) {
  const device: LayoutGuideDevice = width < 600 ? "mobile" : width < 1024 ? "tablet" : "desktop";
  return { device, ...guideLayouts[device] };
}

export function validLayoutGuideMargin(margin: unknown, width: number): margin is number {
  return typeof margin === "number" && Number.isInteger(margin) && margin >= 0 && margin <= Math.floor(width / 4);
}

export function readLayoutGuideMargins(raw: unknown): LayoutGuideMargins {
  const saved = raw && typeof raw === "object" ? raw as Partial<LayoutGuideMargins> : {};
  return Object.fromEntries(layoutGuideDevices.map(device => {
    const { margin, width } = guideLayouts[device];
    const value = saved[device];
    return [device, validLayoutGuideMargin(value, width) ? value : margin];
  })) as LayoutGuideMargins;
}

export function guidePositions(width: number, count: number, margin: number): number[] {
  if (!Number.isFinite(width) || width <= 0 || !validLayoutGuideMargin(margin, width) || ![4, 8, 12].includes(count)) return [];
  const usable = width - margin * 2;
  return Array.from({ length: count + 1 }, (_, i) => margin + usable * i / count);
}
