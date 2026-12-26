// Stands in for the add-on with the finished designs, which is not in this
// repository. The galleries, the inserting and the editing are the app's and
// are tested with it; the add-on tests its own designs.
const still = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAUCAIAAABj86gYAAAAIElEQVR42mOwiaqgKWIYtWDUglELRi0YtWDUglELiEEApWejH+cPvlgAAAAASUVORK5CYII=";
// By address, so that a test can make it fail.
const clip = "/add-on/sections/1.0.0/test-clip.webm";

const words = {
  features: ["Test features", "Caractéristiques d’essai"], gallery: ["Test gallery", "Galerie d’essai"],
  testimonials: ["Test voices", "Avis d’essai"], pricing: ["Test prices", "Tarifs d’essai"],
  team: ["Test team", "Équipe d’essai"], logos: ["Test logos", "Logos d’essai"],
  steps: ["Test steps", "Étapes d’essai"], blog: ["Test articles", "Articles d’essai"],
  events: ["Test events", "Événements d’essai"], footer: ["Test footer", "Pied de page d’essai"],
};

function body(kind, items, { group, heading, paragraph, photo, grid }) {
  if (kind === "steps" || kind === "features") {
    return [{ type: "list", props: kind === "steps" ? { ordered: "true", listSteps: "circle" } : {},
      children: items.map((text) => ({ type: "list-item", props: { text, sectionSample: "true" } })) }];
  }
  if (kind === "testimonials") return items.map((cite) => ({ type: "quote", props: { text: "Sample", cite, sectionSample: "true" } }));
  const picture = ["gallery", "logos", "team"].includes(kind);
  return [grid(items.map((name) => group({}, [...(picture ? [photo()] : []), heading(name, "3"), paragraph("Sample")])))];
}

const section = (kind) => (french, pieces) => ({
  title: words[kind][french ? 1 : 0],
  introduction: french ? "Une introduction." : "An introduction.",
  body: body(kind, (french ? ["Un", "Deux", "Trois"] : ["One", "Two", "Three"]).map((n) => `${french ? "Point" : "Item"} ${n.toLowerCase()}`), pieces),
  ...(kind === "footer" && { before: [pieces.logo ?? { type: "site-title", props: { level: "0" } }] }),
});

const group = (props, ...children) => ({ type: "group", props, children });
const box = { tag: "section", layout: "stack", padding: "4rem 2rem" };

function opening(host, look, doc, pageId, extras) {
  const french = host.isFrench(doc, pageId);
  const target = host.heroDestination(doc, pageId);
  const second = host.heroSecondaryDestinations(doc, pageId).find((page) => page.id === extras.secondaryPage);
  return [
    { type: "paragraph", props: { text: extras.badge?.trim() || "Test overline" } },
    { type: "heading", props: { text: `${french ? "Titre" : "Title"} ${look}`, level: "2", fontSize: "2rem", "fontSize@desktop": "3rem" } },
    { type: "paragraph", props: { text: "Test words" } },
    { type: "button", props: { text: french ? "Découvrir" : "Explore", ...(target ? { page: target.id } : { url: "#" }) } },
    ...(second ? [{ type: "button", props: { text: second.title, page: second.id, style: "outline" } }] : []),
  ];
}

const picture = { key: "still", url: still, name: "test-still.png", type: "image/png" };
const film = { key: "clip", url: clip, name: "test-clip.webm", type: "video/webm" };
const looks = {
  cinematic: { files: [picture, film], build: (words, files, tint) => group({ ...box, minHeight: "32rem", backgroundMode: "video",
    backgroundVideo: files.clip, backgroundImage: files.still, backgroundSize: "cover", backgroundPosition: "center",
    gradientFrom: tint, gradientTo: tint, gradientAngle: "135", backgroundOverlayOpacity: "50" }, ...words) },
  split: { files: [picture], build: (words, files) => group(box, { type: "columns", children: [
    { type: "column", props: { width: "50%" }, children: words },
    { type: "column", props: { width: "50%" }, children: [{ type: "image", props: { src: files.still, alt: "Test picture" } }] },
  ] }) },
  editorial: { files: [], build: (words) => group(box, ...words) },
  centered: { files: [], build: (words) => group({ ...box, textAlign: "center" }, ...words) },
  statement: { files: [], build: (words) => group({ ...box, maxWidth: "40rem" }, ...words) },
};

const part = (id, name, body) => ({ id, name: { en: name, fr: `${name} (fr)` }, frame: "stack",
  make: (french) => group({ tag: "section", layout: "stack" },
    { type: "heading", props: { text: `${french ? "Partie" : "Part"} ${id}`, level: "2" } }, body(french)) });
const sample = (type, text) => ({ type, props: { text, sectionSample: "true" } });

const kits = [
  { id: "contact", name: { en: "Test contact", fr: "Contact d’essai" },
    pieces: [{ id: "hero", frame: "compact" }, { id: "contact", frame: "panel" }, { id: "faq", frame: "stack" }] },
  { id: "steps", name: { en: "Test steps", fr: "Étapes d’essai" },
    pieces: [{ id: "hero", frame: "center" }, { id: "steps", frame: "stack" }, { id: "cta", frame: "band" }] },
  { id: "article", name: { en: "Test article", fr: "Article d’essai" },
    pieces: [{ id: "hero", frame: "compact", composition: "text" }, { id: "image-text", frame: "editorial" }, { id: "blog", frame: "stack" }] },
  { id: "publication", name: { en: "Test publication", fr: "Publication d’essai" },
    hint: { en: "A page layout, not a CMS post.", fr: "Une mise en page, pas un article du CMS." },
    pieces: [
      part("overview", "Test overview", () => sample("paragraph", "Test summary")),
      part("facts", "Test facts", () => ({ type: "list", children: ["Test author", "Test date"].map((text) => sample("list-item", text)) })),
      part("files", "Test files", () => ({ type: "download-list" })),
    ] },
];

export default (host) => ({
  sections: Object.fromEntries(Object.keys(words).map((kind) => [kind, section(kind)])),
  heroes: Object.entries(looks).map(([id, { files, build }]) => ({
    id, look: id, icon: "template", files,
    name: { en: `Test ${id}`, fr: `Essai ${id}` }, hint: { en: "For tests", fr: "Pour les essais" },
    make: (doc, pageId, stored, extras) => build(opening(host, id, doc, pageId, extras), stored, doc.tokens.colors?.[0]?.slug),
  })),
  kits,
});
