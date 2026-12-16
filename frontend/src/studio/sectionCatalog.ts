import { alternateLanguage, primaryLanguage, type DNode, type Doc, type Props } from "./doc";
import { heroDestination } from "./heroPatternModel";
import type { FAQMode, HeroComposition, SectionCategory, SectionFrame } from "./sectionModel";

type Pair = readonly [string, string];
const content: Record<SectionCategory, readonly [Pair, Pair, Pair, Pair, Pair]> = {
  hero: [["Introduce your work", "Présentez votre travail"], ["A clear idea, close to the people it serves.", "Une idée claire, proche des personnes à qui elle s’adresse."], ["Who you help", "Votre public"], ["What you do", "Votre activité"], ["Where to begin", "Par où commencer"]],
  "image-text": [["Tell the story behind the image", "Racontez l’histoire derrière l’image"], ["Pair a strong image with a short explanation.", "Associez une image forte à une explication courte."], ["The story", "L’histoire"], ["A closer look", "Un regard de près"], ["The next step", "La prochaine étape"]],
  features: [["What makes this useful", "Ce qui fait la différence"], ["Put the most important benefits first.", "Présentez les avantages les plus importants."], ["Designed for clarity", "Pensé pour la clarté"], ["Easy to use", "Simple à utiliser"], ["Built to last", "Conçu pour durer"]],
  cards: [["Explore the work", "Explorez le travail"], ["Give each item a clear reason to read on.", "Donnez une raison claire de découvrir chaque élément."], ["First project", "Premier projet"], ["Second project", "Deuxième projet"], ["Third project", "Troisième projet"]],
  gallery: [["Work in pictures", "Le travail en images"], ["Use a small selection of images to tell one story.", "Racontez une histoire avec une sélection d’images."], ["Opening image", "Image d’ouverture"], ["Detail image", "Image de détail"], ["Closing image", "Image de clôture"]],
  testimonials: [["What people say", "Ce que les gens disent"], ["Make room for real voices and the context behind them.", "Faites place à de vrais témoignages et à leur contexte."], ["First testimonial", "Premier témoignage"], ["Second testimonial", "Deuxième témoignage"], ["Third testimonial", "Troisième témoignage"]],
  pricing: [["Compare your options", "Comparez les options"], ["Explain who each option is for and what it includes.", "Expliquez à qui chaque option s’adresse et ce qu’elle comprend."], ["Starter", "Essentiel"], ["Standard", "Standard"], ["Advanced", "Avancé"]],
  team: [["Meet the team", "Rencontrez l’équipe"], ["Show the people behind the work.", "Présentez les personnes derrière le travail."], ["First team member", "Premier membre de l’équipe"], ["Second team member", "Deuxième membre de l’équipe"], ["Third team member", "Troisième membre de l’équipe"]],
  logos: [["Organisations we work with", "Les organisations avec lesquelles nous travaillons"], ["Use marks you have permission to display.", "Utilisez les logos que vous avez l’autorisation d’afficher."], ["First logo", "Premier logo"], ["Second logo", "Deuxième logo"], ["Third logo", "Troisième logo"]],
  steps: [["How it works", "Comment ça marche"], ["Guide visitors from the first step to the outcome.", "Guidez les visiteurs de la première étape au résultat."], ["Get in touch", "Prenez contact"], ["Agree on a plan", "Convenez d’un plan"], ["Start the work", "Lancez le travail"]],
  faq: [["Frequently asked questions", "Questions fréquentes"], ["Useful answers before taking the next step.", "Des réponses utiles avant la prochaine étape."], ["How do I get started?", "Comment commencer ?"], ["What should I prepare?", "Que dois-je préparer ?"], ["Where can I get help?", "Où trouver de l’aide ?"]],
  contact: [["Get in touch", "Prenez contact"], ["Tell visitors how and when they can reach you.", "Indiquez comment et quand vous contacter."], ["Address", "Adresse"], ["Opening hours", "Horaires"], ["Contact details", "Coordonnées"]],
  cta: [["Ready for the next step?", "Prêt pour la prochaine étape ?"], ["Give visitors one clear action to take.", "Proposez une seule action claire aux visiteurs."], ["Learn more", "En savoir plus"], ["What happens next", "La suite"], ["Before you start", "Avant de commencer"]],
  blog: [["Recent articles", "Articles récents"], ["Introduce a few selected reads.", "Présentez quelques articles choisis."], ["First article", "Premier article"], ["Second article", "Deuxième article"], ["Third article", "Troisième article"]],
  events: [["Upcoming events", "Prochains événements"], ["Share the essentials before people make plans.", "Donnez les informations utiles avant que les visiteurs ne s’organisent."], ["First event", "Premier événement"], ["Second event", "Deuxième événement"], ["Third event", "Troisième événement"]],
  footer: [["Keep in touch", "Restons en contact"], ["Help visitors find what matters at the end of the page.", "Aidez les visiteurs à retrouver l’essentiel en fin de page."], ["About", "À propos"], ["Useful links", "Liens utiles"], ["Contact", "Contact"]],
};

const heading = (text: string, level: string): DNode => ({ type: "heading", props: { text, level, sectionSample: "true" } });
const paragraph = (text: string): DNode => ({ type: "paragraph", props: { text, sectionSample: "true" } });
const group = (props: Props, children: DNode[]): DNode => ({ type: "group", props, children });
const slot = (name: string, children: DNode[]): DNode => group({ sectionSlot: name }, children);

function findLogo(nodes: DNode[] | null | undefined): DNode | undefined {
  for (const node of nodes ?? []) {
    if (node.type === "site-logo" && node.props?.src) return node;
    const nested = findLogo(node.children);
    if (nested) return nested;
  }
}

type HeroExtras = { badge?: string; secondaryPage?: string };

export function heroSecondaryDestinations(doc: Doc, pageId: string) {
  const active = doc.pages?.find(page => page.id === pageId);
  if (!active) return [];
  const locale = alternateLanguage(doc, active);
  const primary = heroDestination(doc, pageId);
  return (doc.pages ?? []).filter(page => page.id !== pageId && page.id !== primary?.id
    && page.status === "publish" && alternateLanguage(doc, page) === locale);
}

export function makeSection(doc: Doc, pageId: string, category: SectionCategory, frame: SectionFrame, faqMode: FAQMode = "multiple", heroComposition: HeroComposition = "standard", heroExtras: HeroExtras = {}, pricingData?: string, gallery = false): DNode {
  const page = doc.pages?.find(p => p.id === pageId);
  const french = (page?.language || primaryLanguage(doc)).toLowerCase().split("-")[0] === "fr";
  const [title, introduction, ...items] = content[category].map(pair => pair[french ? 1 : 0]);
  const examples = french ? "Exemple à remplacer" : "Sample to replace";
  const photo = (): DNode => ({ type: "image", props: { src: "", alt: "" } });
  const lead: DNode[] = [heading(title, "2"), paragraph(introduction)];
  const target = heroDestination(doc, pageId);
  const link: DNode[] = target && ["hero", "cta", "footer"].includes(category)
    ? [{ type: "button", props: { text: french ? "Découvrir" : "Explore", page: target.id } }] : [];
  if (category === "hero") {
    const badge = heroExtras.badge?.trim();
    if (badge) lead.unshift({ type: "paragraph", props: {
      text: badge, fontSize: "0.78rem", fontWeight: "700", letterSpacing: "0.12em", textTransform: "uppercase",
    } });
    const secondary = heroSecondaryDestinations(doc, pageId).find(page => page.id === heroExtras.secondaryPage);
    if (secondary) link.push({ type: "button", props: { text: secondary.title, page: secondary.id, style: "outline" } });
  }
  const grid = (entries: DNode[]): DNode => ({
    type: "columns", props: { gap: "1.2rem" },
    children: entries.map(entry => ({ type: "column", props: { width: "33.333%" }, children: [entry] })),
  });
  const item = (name: string, image = false): DNode => group({}, [
    ...(image ? [photo()] : []), heading(name, "3"), paragraph(examples),
  ]);
  let body: DNode[];
  switch (category) {
    case "pricing":
      body = pricingData ? [] : [grid(items.map(name => item(name)))];
      break;
    case "faq":
      body = items.map(summary => ({ type: "details", props: { summary, sectionSample: "true" }, children: [paragraph(examples)] }));
      break;
    case "steps":
    case "features":
      body = [{ type: "list", props: category === "steps" ? { ordered: "true" } : {},
        children: items.map(text => ({ type: "list-item", props: { text, sectionSample: "true" } })) }];
      break;
    case "image-text":
      body = [photo()];
      break;
    case "hero":
      switch (heroComposition) {
        case "text":
          body = [];
          break;
        case "form":
          body = [{ type: "contact-form", props: {
            nameLabel: french ? "Nom" : "Name",
            emailLabel: french ? "Adresse e-mail" : "Email",
            messageLabel: "Message",
            submitLabel: french ? "Envoyer" : "Send",
          } }];
          break;
        case "slider":
          body = [{ type: "slideshow", props: { transition: "fade" },
            children: items.slice(0, 2).map(name => ({ type: "slide", props: { minHeight: "14rem" },
              children: [heading(name, "3"), paragraph(examples)],
            })) }];
          break;
        default:
          body = [paragraph(items[0]), paragraph(items[1])];
      }
      break;
    case "testimonials":
      body = items.map(citation => ({ type: "quote", props: { text: examples, cite: citation, sectionSample: "true" } }));
      break;
    case "gallery":
      // A legacy Gallery remains the generic layout.
      body = gallery ? [] : [grid(items.map(name => group({}, [photo(), paragraph(name)])))];
      break;
    case "logos":
      body = [grid(items.map(name => group({}, [photo(), paragraph(name)])))];
      break;
    case "team":
      body = [grid(items.map(name => item(name, true)))];
      break;
    case "footer": {
      const logo = doc.parts?.map(part => findLogo(part.nodes)).find(Boolean);
      if (logo) lead.unshift(logo);
      else lead.unshift({ type: "site-title", props: { level: "0" } });
      body = [grid(items.map(name => item(name)))];
      break;
    }
    case "cta":
      body = [paragraph(items[1])];
      break;
    default:
      body = [grid(items.map(name => item(name)))];
  }
  return group({ tag: category === "footer" ? "footer" : "section", sectionCategory: category, sectionFrame: frame,
    ...(category === "faq" ? { faqMode } : {}), ...(category === "pricing" && pricingData ? { pricingData } : {}) }, [
    slot("lead", lead),
    ...(category === "hero" && heroComposition === "text" ? [] : [slot("body", body)]),
    ...(link.length ? [slot("action", link)] : []),
  ]);
}

// Compare the entire slot with a fresh built-in, not just its node type
// or a sample marker. Any changed text, asset, style, or extra node means
// it belongs to the author and cannot be replaced here.
function orderedValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(orderedValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
      .map(([key, child]) => [key, orderedValue(child)]));
  }
  return value;
}
const bodiesOf = (node: DNode) => (node.children ?? []).filter(child => child.props?.sectionSlot === "body");

export function heroCompositionState(doc: Doc, pageId: string, node: DNode): { composition: HeroComposition; replaceable: boolean; canKeepBody: boolean } {
  const slots = bodiesOf(node);
  const body = slots[0]?.children ?? [];
  const composition = slots.length === 0 ? "text" : body.length === 1 && body[0].type === "contact-form" ? "form" :
    body.length === 1 && body[0].type === "slideshow" ? "slider" : "standard";
  const leads = (node.children ?? []).filter(child => child.props?.sectionSlot === "lead");
  if (node.type !== "group" || node.props?.sectionCategory !== "hero" || slots.length > 1 ||
      (slots.length === 1 && slots[0].type !== "group") || leads.length !== 1 || leads[0].type !== "group") {
    return { composition, replaceable: false, canKeepBody: false };
  }
  const expected = bodiesOf(makeSection(doc, pageId, "hero", "stack", "multiple", composition));
  const replaceable = JSON.stringify(orderedValue(slots)) === JSON.stringify(orderedValue(expected));
  return { composition, replaceable, canKeepBody: !replaceable && slots.length === 1 };
}

export function changeUnmodifiedHeroComposition(doc: Doc, pageId: string, node: DNode, choice: HeroComposition): DNode | null {
  const state = heroCompositionState(doc, pageId, node);
  if (node.props?.sectionCategory !== "hero" || !state.replaceable) return null;
  if (choice === state.composition) return node;
  const [body] = bodiesOf(makeSection(doc, pageId, "hero", "stack", "multiple", choice));
  const children = [...(node.children ?? [])];
  const index = children.findIndex(child => child.props?.sectionSlot === "body");
  const lead = children.findIndex(child => child.props?.sectionSlot === "lead");
  children.splice(index < 0 ? lead + 1 : index, index < 0 ? 0 : 1, ...(body ? [body] : []));
  return { ...node, children };
}

/** Change the main preset while keeping an authored body as an editable,
 * ordinary full-width child. Never distribute, duplicate or flatten its tree. */
export function changeHeroCompositionKeepingAuthoredBody(doc: Doc, pageId: string, node: DNode, choice: HeroComposition): DNode | null {
  const state = heroCompositionState(doc, pageId, node);
  if (state.replaceable) return changeUnmodifiedHeroComposition(doc, pageId, node, choice);
  if (!state.canKeepBody) return null;
  if (state.composition === choice) return node;
  const children = [...(node.children ?? [])];
  const index = children.findIndex(child => child.props?.sectionSlot === "body");
  const [authored] = children.splice(index, 1);
  const props = { ...authored.props };
  delete props.sectionSlot;
  const lead = children.findIndex(child => child.props?.sectionSlot === "lead");
  const [main] = bodiesOf(makeSection(doc, pageId, "hero", "stack", "multiple", choice));
  if (main) children.splice(lead + 1, 0, main);
  children.push({ ...authored, props });
  return { ...node, children };
}

export function sectionPreview(doc: Doc, pageId: string, node: DNode, original: boolean): Doc | undefined {
  if (!doc.pages?.some(p => p.id === pageId)) return;
  let templateId = "section-preview";
  for (let suffix = 1; doc.templates?.some(t => t.id === templateId); suffix++) templateId = `section-preview-${suffix}`;
  const palettes = [{ slug: "preview-paper", name: "Paper", value: "#f5f2ed" }, { slug: "preview-ink", name: "Ink", value: "#282320" }];
  return {
    ...doc,
    pages: doc.pages.map(p => p.id === pageId ? { ...p, nodes: [node], template: templateId } : p),
    templates: [...(doc.templates ?? []), { id: templateId, name: "Section preview", nodes: [{ type: "content" }] }],
    tokens: original ? {
      ...doc.tokens,
      colors: [...(doc.tokens.colors ?? []).filter(c => !palettes.some(p => p.slug === c.slug)), ...palettes],
      fonts: [...(doc.tokens.fonts ?? []).filter(f => f.slug !== "preview-type"), { slug: "preview-type", name: "Editorial", stack: "Georgia, serif" }],
      base: { ...doc.tokens.base, background: "preview-paper", text: "preview-ink", font: "preview-type", headingFont: "preview-type" },
    } : doc.tokens,
  };
}
