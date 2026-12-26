import { useState } from "react";
import type { StarterInfo } from "../api";
import { Icon } from "../studio/icons";

// The packaged WebView uses a different origin from the browser server.
// Use a real, self-contained capture rather than a miniature HTML document
// whose styles and assets depend on how that WebView resolves subresources.
// The same page at twice the size is in "large", for the preview on Home.
// Pictures of its other pages are in "views", as <id>-1.webp and up.
// A starter from an add-on brings its own pictures.
const covers = import.meta.glob<string>("./starter-covers/**/*.webp", {
  eager: true, query: "?url&no-inline", import: "default",
});

const viewCounts = new Map<string, number>();
for (const file of Object.keys(covers)) {
  const id = /\/views\/(.+)-\d+\.webp$/.exec(file)?.[1];
  if (id) viewCounts.set(id, (viewCounts.get(id) ?? 0) + 1);
}

/** How many pictures a starter has: its home page and some of its other pages. */
export const pictureCount = ({ id, addOn, views }: Pick<StarterInfo, "id" | "addOn" | "views">) => 1 + ((addOn ? views : viewCounts.get(id)) ?? 0);

// "view" is the number of a picture of another page, 0 for the cover.
export function StarterCover({ starter: { id, addOn }, large, view = 0 }: { starter: Pick<StarterInfo, "id" | "addOn">; large?: boolean; view?: number }) {
  const src = addOn ? `/starter-preview/${encodeURIComponent(id)}/${view ? `view-${view}` : large ? "cover-large" : "cover"}.webp`
    : covers[`./starter-covers/${view ? `views/${id}-${view}` : large ? `large/${id}` : id}.webp`];
  const [failed, setFailed] = useState<string>();
  if (!src || failed === src) {
    return <span className="starter-cover-fallback"><Icon name={id === "blank" ? "new" : "template"} size={24} /></span>;
  }
  return <img className="starter-cover" src={src} alt="" width={large ? 1280 : 640} height={large ? 720 : 360}
    loading="lazy" decoding="async" draggable={false} onError={() => setFailed(src)} />;
}
