import { useState } from "react";
import { Icon } from "../studio/icons";

// The packaged WebView uses a different origin from the browser server.
// Use a real, self-contained capture rather than a miniature HTML document
// whose styles and assets depend on how that WebView resolves subresources.
const covers = import.meta.glob<string>("./starter-covers/*.webp", {
  eager: true, query: "?url&no-inline", import: "default",
});

export function StarterCover({ id }: { id: string }) {
  const src = covers[`./starter-covers/${id}.webp`];
  const [failed, setFailed] = useState<string>();
  if (!src || failed === src) {
    return <span className="starter-cover-fallback"><Icon name={id === "blank" ? "new" : "template"} size={24} /></span>;
  }
  return <img className="starter-cover" src={src} alt="" width={640} height={360}
    loading="lazy" decoding="async" draggable={false} onError={() => setFailed(src)} />;
}
