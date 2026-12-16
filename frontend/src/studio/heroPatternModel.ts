import { alternateLanguage, primaryLanguage, type DNode, type Doc, type Props } from "./doc";

export const heroPatternIds = ["cinematic", "split", "editorial", "centered", "statement"] as const;
export type HeroPatternId = (typeof heroPatternIds)[number];
type HeroMedia = { poster?: string; video?: string };
export type HeroExtras = { badge?: string; secondaryPage?: string };

const examples = {
  en: {
    cinematic: {
      overline: "A new perspective",
      title: "Make space for what matters",
      body: "A thoughtful introduction to your work, your point of view, and what comes next.",
    },
    split: {
      overline: "An introduction",
      title: "A better way to begin",
      body: "Give visitors a clear sense of who you are and why your work matters.",
    },
    editorial: {
      overline: "Our story",
      title: "An idea worth sharing",
      body: "Start with a clear message. Tell visitors what you do, who it’s for, and where to go next.",
    },
    centered: {
      overline: "Welcome",
      title: "A place for better work",
      body: "Give people an inviting first look at what you make and why it matters.",
    },
    statement: {
      overline: "What we believe",
      title: "Start with a clear idea",
      body: "Put the big idea first. Then give visitors a simple next step.",
    },
    imageAlt: "Abstract architectural study in warm stone and charcoal",
    cta: "Explore",
  },
  fr: {
    cinematic: {
      overline: "Un nouveau regard",
      title: "Faire place à l’essentiel",
      body: "Présentez votre travail, votre démarche et la suite en quelques mots.",
    },
    split: {
      overline: "Bienvenue",
      title: "Un bon point de départ",
      body: "Présentez votre équipe, votre projet et ce qui le rend utile.",
    },
    editorial: {
      overline: "Notre histoire",
      title: "Une idée qui mérite d’être partagée",
      body: "Expliquez ce que vous faites, à qui vous vous adressez et ce que vos visiteurs peuvent faire ensuite.",
    },
    centered: {
      overline: "Bienvenue",
      title: "Un lieu pour mieux travailler",
      body: "Présentez ce que vous créez et pourquoi votre travail compte.",
    },
    statement: {
      overline: "Notre conviction",
      title: "Commencer par une idée claire",
      body: "Présentez votre idée, puis proposez une action simple à vos visiteurs.",
    },
    imageAlt: "Étude architecturale abstraite, en pierre chaude et anthracite",
    cta: "Découvrir",
  },
};

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((offset) => {
    const channel = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function group(props: Props, ...children: DNode[]): DNode {
  return { type: "group", props, children };
}

export function heroDestination(doc: Doc, pageId: string) {
  const active = doc.pages?.find(({ id }) => pageId === id);
  if (!active) return undefined;
  const locale = alternateLanguage(doc, active);
  const destination = (doc.pages ?? []).filter((page) => page.id !== pageId && page.status === "publish" && alternateLanguage(doc, page) === locale);
  return destination.find((page) => !page.home) ?? destination[0];
}

export function heroSecondaryDestinations(doc: Doc, pageId: string) {
  const active = doc.pages?.find(page => page.id === pageId);
  if (!active) return [];
  const locale = alternateLanguage(doc, active);
  const primary = heroDestination(doc, pageId);
  return (doc.pages ?? []).filter(page => page.id !== pageId && page.id !== primary?.id
    && page.status === "publish" && alternateLanguage(doc, page) === locale);
}

// Patterns are new ordinary design nodes. This function owns no document
// mutations or upload; it receives project-local references after upload.
export function makeHeroPattern(id: HeroPatternId, doc: Doc, pageId: string, media: HeroMedia = {}, extras: HeroExtras = {}): DNode {
  const active = doc.pages?.find(({ id }) => pageId === id);
  const language = active?.language || primaryLanguage(doc);
  const copy = language.split("-")[0].toLowerCase() === "fr" ? examples.fr : examples.en;
  const { overline, title, body } = copy[id];
  const target = heroDestination(doc, pageId);
  const secondaryPage = extras.secondaryPage && heroSecondaryDestinations(doc, pageId).find(page => page.id === extras.secondaryPage);
  const badge = extras.badge?.trim();
  const palette = (doc.tokens.colors ?? []).map((color) => ({ ...color, tone: luminance(color.value) })).sort((a, b) => a.tone - b.tone);
  const dark = palette[0], light = palette[palette.length - 1];
  const suitableTint = dark && light && light.tone > 0.70 && dark.tone < 0.12;
  const shadow = suitableTint ? dark.slug : undefined;
  const foreground = suitableTint ? light.slug : undefined;
  const secondary = suitableTint ? [...palette].reverse().find(({ tone }) => tone < 0.12)?.slug ?? shadow : undefined;
  const content = group({ layout: "stack", gap: "1.05rem", maxWidth: id === "cinematic" ? "43rem" : "47rem" },
    { type: "paragraph", props: { text: badge || overline, fontSize: "0.78rem", fontWeight: "700", letterSpacing: "0.12em", textTransform: "uppercase" } },
    {
      type: "heading",
      props: { text: title, level: "2", fontSize: id === "editorial" ? "2.5rem" : "2.2rem", "fontSize@desktop": id === "editorial" ? "4.3rem" : "3.6rem", lineHeight: "1.08" },
    },
    { type: "paragraph", props: { text: body, fontSize: "1.05rem", lineHeight: "1.55", maxWidth: "33rem" } },
    { type: "button", props: { text: copy.cta, style: id === "cinematic" && suitableTint ? "outline" : "fill", ...(target ? { page: target.id } : { url: "#" }) } },
    ...(secondaryPage ? [{ type: "button" as const, props: { text: secondaryPage.title, page: secondaryPage.id, style: "outline" } }] : []),
  );
  const section: Props = { tag: "section", layout: "stack", gap: "0", padding: "2.5rem 1.25rem", "padding@desktop": "4.75rem 3rem" };
  if (id === "cinematic") {
    if (!media.poster || !media.video) throw new Error("Missing cinematic pattern media");
    // The renderer puts a host's image on the same layer as its tint,
    // above the video. The outer box therefore owns the still and the
    // inner box owns the video/gradient. The still remains visible when
    // reduced motion hides the video or the clip cannot load.
    const videoLayer = group({
      layout: "stack", justify: "center", minHeight: "32rem", "minHeight@desktop": "40rem",
      padding: "3.5rem 1.35rem", "padding@tablet": "4.5rem 3rem", "padding@desktop": "5.5rem 4.5rem",
      backgroundVideo: media.video, color: foreground,
      gradientFrom: shadow, gradientTo: secondary, gradientAngle: "135", backgroundOverlayOpacity: suitableTint ? "77" : undefined,
    }, suitableTint ? content : group({
      padding: "1.25rem", layout: "stack", background: doc.tokens.base.background, color: doc.tokens.base.text, maxWidth: "45rem",
    }, content));
    return group({
      ...section, padding: "0", "padding@desktop": "0", backgroundImage: media.poster,
      backgroundSize: "cover", backgroundPosition: "center",
    }, videoLayer);
  }
  if (id === "split") {
    if (!media.poster) throw new Error("Missing split pattern image");
    return group(section, {
      type: "columns",
      children: [
        { type: "column", children: [group({ layout: "stack", justify: "center", minHeight: "100%", padding: "0.25rem 0" }, content)] },
        { type: "column", children: [{ type: "image", props: { src: media.poster, alt: copy.imageAlt, borderRadius: "2px", boxWidth: "100%" } }] },
      ],
    });
  }
  if (id === "centered") {
    if (!media.poster) throw new Error("Missing centered pattern image");
    return group({
      ...section, alignItems: "center", justify: "center", minHeight: "22rem", "minHeight@desktop": "29rem",
      backgroundImage: media.poster, backgroundSize: "cover", backgroundPosition: "center",
      color: foreground, gradientFrom: shadow, gradientTo: secondary, gradientAngle: "180",
      backgroundOverlayOpacity: suitableTint ? "80" : undefined,
    }, group({
      layout: "stack", gap: "1.05rem", alignItems: "center", textAlign: "center", maxWidth: "41rem",
      ...(suitableTint ? {} : { background: doc.tokens.base.background, color: doc.tokens.base.text, padding: "1.5rem" }),
    }, ...content.children!));
  }
  if (id === "statement") {
    return group({
      ...section, "padding@desktop": "5.25rem 3rem",
      background: shadow ?? doc.tokens.base.background, color: foreground ?? doc.tokens.base.text,
    }, {
      type: "columns",
      children: [
        { type: "column", children: [group({ layout: "stack", gap: "0.75rem" }, ...content.children!.slice(0, 2))] },
        { type: "column", children: [group({ layout: "stack", justify: "center", gap: "1.05rem", minHeight: "100%" }, ...content.children!.slice(2))] },
      ],
    });
  }
  return group({ ...section, layout: "constrained", "padding@desktop": "6rem 3rem" }, content);
}
