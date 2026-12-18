import { slugify, updateTokens, type Doc } from "./doc";

// tokenSlug makes a token slug from a name: lowercase, starting with a
// letter, unique among taken (the validator's rule).
export function tokenSlug(name: string, taken: Iterable<string>): string {
  let base = slugify(name).slice(0, 50) || "token";
  if (!/^[a-z]/.test(base)) base = "t-" + base;
  const used = new Set(taken);
  let out = base;
  for (let n = 2; used.has(out); n++) out = `${base}-${n}`;
  return out;
}

// setStyleToken sets one style property of tokens.body (target "body") or
// of a tokens.elements entry (target "element:<key>"); "" removes it, and
// empty maps are dropped so the file stays clean.
export function setStyleToken(doc: Doc, target: string, key: string, value: string): Doc {
  return updateTokens(doc, (t) => {
    if (target === "body") {
      const body = { ...(t.body ?? {}) };
      if (value === "") delete body[key];
      else body[key] = value;
      if (Object.keys(body).length) t.body = body;
      else delete t.body;
      return;
    }
    const el = target.replace(/^element:/, "");
    const elements = { ...(t.elements ?? {}) };
    const m = { ...(elements[el] ?? {}) };
    if (value === "") delete m[key];
    else m[key] = value;
    if (Object.keys(m).length) elements[el] = m;
    else delete elements[el];
    if (Object.keys(elements).length) t.elements = elements;
    else delete t.elements;
  });
}
