export type EmbedProvider = "youtube" | "vimeo";
type EmbedVideo = { provider: EmbedProvider; id: string };

const ids = { youtube: /^[A-Za-z0-9_-]{11}$/, vimeo: /^\d{6,12}$/ };
const youtube = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"]);
const vimeo = new Set(["vimeo.com", "www.vimeo.com", "player.vimeo.com"]);

export function parseEmbedVideo(value: string, fallback: string): EmbedVideo | undefined {
  const input = value.trim();
  if ((fallback === "youtube" || fallback === "vimeo") && ids[fallback].test(input)) return { provider: fallback, id: input };
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return;
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port) return;
  const path = url.pathname.split("/").filter(Boolean);
  const host = url.hostname.toLowerCase();
  let provider: EmbedProvider | undefined;
  let id = "";
  if (host === "youtu.be" && path.length === 1) {
    provider = "youtube";
    id = path[0];
  } else if (youtube.has(host)) {
    provider = "youtube";
    if (url.pathname === "/watch") id = url.searchParams.get("v") ?? "";
    else if (path.length === 2 && ["embed", "shorts", "live"].includes(path[0])) id = path[1];
  } else if (vimeo.has(host)) {
    provider = "vimeo";
    if (path.length === 1) id = path[0];
    else if (path.length === 2 && path[0] === "video") id = path[1];
  }
  return provider && ids[provider].test(id) ? { provider, id } : undefined;
}

export function shownVideoSource(id: string, provider: string): string {
  if (!id) return "";
  if (provider === "youtube" && ids.youtube.test(id)) return `https://youtu.be/${id}`;
  if (provider === "vimeo" && ids.vimeo.test(id)) return `https://vimeo.com/${id}`;
  return id;
}
