// The row schema already stores widths on its columns. Custom editor
// choices compile down to those same CSS widths, not a second layout model.
export const maxColumns = 12;

export function weightedColumns(input: string): string[] | null {
  const tokens = input.trim().split(":").map((value) => value.trim());
  if (!tokens.length || tokens.length > maxColumns || tokens.some((value) => !/^[1-9]\d{0,2}$/.test(value))) return null;
  const parts = tokens.map(Number);
  if (parts.every((n) => n === parts[0])) return parts.map(() => "");
  const denominator = parts.reduce((a, b) => a + b, 0);
  // Keep exactly 100% after rounding each width to thousandths of a percent.
  const exact = parts.map((part) => part * 100_000 / denominator);
  const widths = exact.map(Math.floor);
  const remaining = 100_000 - widths.reduce((a, b) => a + b, 0);
  const priority = exact.map((part, i) => ({ i, fraction: part - widths[i] }))
    .sort((a, b) => b.fraction - a.fraction);
  priority.slice(0, remaining).forEach(({ i }) => widths[i]++);
  return widths.map((width) => `${width / 1000}%`);
}
