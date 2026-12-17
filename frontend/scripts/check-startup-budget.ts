// Inspect the production graph, not just the largest file. All eagerly
// imported chunks count, independently compressed as served by a host.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";

const limit = 180_000;
type BuildChunk = { file: string; isEntry?: boolean; isDynamicEntry?: boolean; imports?: string[]; css?: string[] };
const root = resolve(process.cwd(), "dist");
const manifest = JSON.parse(readFileSync(resolve(root, ".vite/manifest.json"), "utf8")) as Record<string, BuildChunk>;
const visited = new Set<string>();
const startup = new Set<string>();
const css = new Set<string>();
function follow(key: string) {
  if (visited.has(key)) return;
  visited.add(key);
  const chunk = manifest[key];
  if (!chunk) throw new Error(`Missing production chunk in manifest: ${key}`);
  if (/\.[cm]?js$/.test(chunk.file)) startup.add(chunk.file);
  for (const file of chunk.css ?? []) css.add(file);
  for (const child of chunk.imports ?? []) follow(child);
}
for (const [key, chunk] of Object.entries(manifest)) if (chunk.isEntry) follow(key);
if (startup.size === 0) throw new Error("No startup JavaScript found in the production manifest.");
const gzipBytes = (files: ReadonlySet<string>) =>
  [...files].reduce((sum, file) => sum + gzipSync(readFileSync(resolve(root, file))).length, 0);
const bytes = gzipBytes(startup);
console.log(`Initial JavaScript: ${bytes.toLocaleString("en-US")} gzip bytes in ${startup.size} chunks (limit ${limit.toLocaleString("en-US")}); initial CSS: ${gzipBytes(css).toLocaleString("en-US")} bytes.`);
if (bytes > limit) process.exitCode = 1;

// Optional screens and the expanded writer use deferred chunks. Inline
// canvas editing, draft recovery and native close still start normally.
for (const path of ["src/screens/NewProject.tsx", "src/screens/ProjectPanel.tsx", "src/studio/ExpandedTextWriter.tsx"]) {
  if (!manifest[path]?.isDynamicEntry || visited.has(path)) {
    console.error(`Optional view is not deferred: ${path}`);
    process.exitCode = 1;
  }
}
