import { searchable } from "../i18n/ribbon";

export type FinderTerms = { labels: string[]; terms?: string; context?: string };

const normalized = (value: string) => searchable(value).trim().replace(/\s+/g, " ");

function oneEdit(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  if (a.length > b.length) [a, b] = [b, a];
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i + 1] === b[i] && a[i] === b[i + 1] && a.slice(i + 2) === b.slice(i + 2));
}

// A negative score means absent. The caller fills exact results first and
// must not preselect a typo-only suggestion for accidental Enter execution.
export function finderRank(query: string, row: FinderTerms): number {
  const q = normalized(query);
  if (!q) return -1;
  const labels = row.labels.map(normalized);
  if (labels.includes(q)) return 0;
  if (labels.some(label => label.startsWith(q))) return 1;
  const words = q.split(" ");
  const hasTerms = (value: string) => words.every(word => value.includes(word));
  if (labels.some(hasTerms)) return 2;
  const direct = labels.join(" ") + " " + normalized(row.terms ?? "");
  const complete = direct + " " + normalized(row.context ?? "");
  const missing = words.filter(word => !complete.includes(word));
  if (!missing.length) return 3;
  if (missing.length !== 1 || missing[0].length < 4) return -1;
  return direct.split(/[^\p{L}\p{N}]+/u).some(word => word.length >= 3 && oneEdit(missing[0], word)) ? 4 : -1;
}
