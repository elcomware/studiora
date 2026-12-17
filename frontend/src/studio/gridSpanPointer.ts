type Point = { x: number; y: number };
type Size = { columns: number; rows: number };
type Frame = { width: number; height: number; scale: number; direction: "ltr" | "rtl";
  columns: number[]; rows: number[]; columnGap: number; rowGap: number };

function measuredEnds(tracks: number[], gap: number, limit: number, extent: number): number[] | null {
  if (!Number.isInteger(limit) || limit < 1 || limit > 12 || tracks.length !== limit ||
      !Number.isFinite(gap) || gap < 0 || !Number.isFinite(extent) || extent <= 0 ||
      !tracks.every(track => Number.isFinite(track) && track >= 1)) return null;
  let position = 0;
  const ends = tracks.map(track => { position += track; const end = position; position += gap; return end; });
  // Fractional CSS pixels are rounded differently by engines. Wrong track
  // counts or a material mismatch indicate a custom or collapsed layout.
  return Math.abs(ends[limit - 1] - extent) <= 2 ? ends : null;
}

function axis(ends: number[], gap: number, start: number, count: number, delta: number): number | null {
  const last = start + count - 1;
  if (!Number.isInteger(count) || count < 1 || last >= ends.length) return null;
  const to = ends[last] + delta;
  const cell = ends.findIndex((end, i) => i >= start && to <= end + gap / 2);
  return (cell < 0 ? ends.length - 1 : cell) - start + 1;
}

export function spanAtGesture(frame: Frame, grid: Size, anchor: number, start: Size, delta: Point): Size | null {
  const xs = measuredEnds(frame.columns, frame.columnGap, grid.columns, frame.width);
  const ys = measuredEnds(frame.rows, frame.rowGap, grid.rows, frame.height);
  if (!xs || !ys || ![delta.x, delta.y, frame.scale].every(Number.isFinite) || frame.scale <= 0 ||
      !Number.isInteger(anchor) || anchor < 0 || anchor >= grid.rows * grid.columns) return null;
  const columns = axis(xs, frame.columnGap, anchor % grid.columns, start.columns,
    delta.x / frame.scale * (frame.direction === "rtl" ? -1 : 1));
  const rows = axis(ys, frame.rowGap, Math.floor(anchor / grid.columns), start.rows, delta.y / frame.scale);
  return columns && rows ? { columns, rows } : null;
}
