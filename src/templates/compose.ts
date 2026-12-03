import { paletteFrom, hexToRgb } from "@/site/color";
import type { Language, SectorId } from "@/site/constants";
import type { Image, Page, Section, SiteConfig } from "@/site/schema";
import { SECTORS_BY_ID, type SectorSpec } from "./sectors";

// Assemble un site complet à partir d'un modèle sectoriel. Ce squelette s'affiche
// immédiatement (première prévisualisation) ; l'IA réécrit ensuite les textes.

export interface ComposeContext {
  name: string;
  city: string;
  sector: SectorId;
  language: Language;
  contact: { email: string; phone: string; whatsapp: string; address: string };
  /** Graine déterministe : même prompt, même variante ; prompts différents, sites différents. */
  seed: number;
  animation: "none" | "subtle" | "premium";
  /** Couleurs demandées par le client : elles remplacent celles du modèle. */
  colors?: { primary?: string; accent?: string; background?: string } | null;
}

/** Hachage FNV-1a 32 bits, stable entre exécutions. */
export function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Remplace {name} et {city} ; si la ville est inconnue, retire proprement « à {city} ». */
export function fill(template: string, ctx: Pick<ComposeContext, "name" | "city">): string {
  let out = template.replaceAll("{name}", ctx.name);
  if (ctx.city) {
    out = out.replaceAll("{city}", ctx.city);
  } else {
    out = out
      .replace(/\s*(?:à|·)\s*\{city\}/g, "")
      .replace(/\{city\}\s*·\s*/g, "")
      .replaceAll("{city}", "");
  }
  return out.replace(/\s{2,}/g, " ").trim();
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ") > max * 0.6 ? cut.lastIndexOf(" ") : cut.length)}…`;
}

function hueOf(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return 30;
  const d = max - min;
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = Math.round(h * 60);
  return h < 0 ? h + 360 : h;
}

const PATTERNS = ["waves", "grid", "blob", "stripes"] as const;

function placeholder(alt: string, hue: number, n: number): Image {
  return { alt, placeholder: { hue: (hue + n * 23) % 360, pattern: PATTERNS[n % PATTERNS.length] } };
}

function offerSection(spec: SectorSpec, id: string, hue: number, preview: boolean): Section {
  const items = preview ? spec.offer.items.slice(0, 3) : spec.offer.items;
  switch (spec.offer.kind) {
    case "products":
      return { id, type: "products", hidden: false, tone: "default", title: spec.offer.title, subtitle: "", category: "", limit: preview ? 8 : 48, layout: "grid" };
    case "menu":
      return {
        id,
        type: "menu",
        hidden: false,
        tone: "muted",
        title: spec.offer.title,
        categories: [
          { name: "Suggestions", items: items.map(([name, description]) => ({ name, description, price: "[Prix]" })) },
        ],
      };
    case "listings":
      return {
        id,
        type: "listings",
        hidden: false,
        tone: "default",
        title: spec.offer.title,
        subtitle: "",
        items: items.map(([title, subtitle], i) => ({
          title,
          subtitle,
          price: "[Prix]",
          image: placeholder(`Photo : ${title}`, hue, i + 2),
          tags: [],
          cta: { label: "Se renseigner", href: "/contact" },
        })),
      };
    case "pricing":
      return {
        id,
        type: "pricing",
        hidden: false,
        tone: "default",
        title: spec.offer.title,
        subtitle: "",
        plans: items.map(([name, price], i) => ({
          name,
          price,
          period: "",
          features: ["[Ce qui est inclus]"],
          highlighted: i === 1,
          cta: { label: "Choisir", href: "/contact" },
        })),
      };
    default:
      return {
        id,
        type: "services",
        hidden: false,
        tone: "default",
        title: spec.offer.title,
        subtitle: "",
        items: items.map(([title, text]) => ({ title, text, price: "" })),
      };
  }
}

export function composeSite(ctx: ComposeContext): SiteConfig {
  const spec = SECTORS_BY_ID[ctx.sector];
  const seed = ctx.seed;
  const [templatePrimary, templateBackground, templateAccent] = spec.palettes[seed % spec.palettes.length];
  const primary = ctx.colors?.primary ?? templatePrimary;
  const background = ctx.colors?.background ?? templateBackground;
  const accent = ctx.colors?.accent ?? (ctx.colors?.primary ? undefined : templateAccent);
  const [heading, body] = spec.fonts[(seed >>> 3) % spec.fonts.length];
  const hue = hueOf(primary);
  const f = (t: string) => fill(t, ctx);
  const location = ctx.city ? ` à ${ctx.city}` : "";

  const heroVariants = [spec.heroVariant, spec.heroVariant, "split", "centered"] as const;
  const featureVariants =
    spec.style === "bold" ? (["bento", "grid"] as const) : spec.style === "editorial" ? (["list", "grid"] as const) : (["grid", "bento"] as const);

  const home: Page = {
    id: "p-home",
    slug: "",
    title: "Accueil",
    showInNav: true,
    seo: {
      title: truncate(`${ctx.name} · ${spec.label}${location}`, 70),
      description: truncate(f(spec.hero.subtitle), 170),
    },
    sections: [
      {
        id: "home-hero",
        type: "hero",
        hidden: false,
        tone: "default",
        variant: heroVariants[(seed >>> 5) % heroVariants.length],
        eyebrow: f(spec.hero.eyebrow),
        title: f(spec.hero.title),
        subtitle: f(spec.hero.subtitle),
        primaryCta: { label: spec.hero.cta, href: `/${spec.offer.pageSlug}` },
        secondaryCta: { label: "Nous contacter", href: "/contact" },
        image: placeholder(`Illustration : ${ctx.name}`, hue, 0),
      },
      {
        id: "home-features",
        type: "features",
        hidden: false,
        tone: "muted",
        variant: featureVariants[(seed >>> 7) % featureVariants.length],
        title: f(spec.features.title),
        subtitle: "",
        items: spec.features.items.map(([icon, title, text]) => ({ icon, title: f(title), text: f(text) })),
      },
      offerSection(spec, "home-offer", hue, true),
      {
        id: "home-about",
        type: "about",
        hidden: false,
        tone: "default",
        title: spec.about.title,
        text: f(spec.about.text),
        image: spec.visual ? placeholder(`Photo : ${ctx.name}`, hue, 1) : undefined,
        highlights: [],
      },
      ...(spec.visual
        ? [
            {
              id: "home-gallery",
              type: "gallery" as const,
              hidden: false,
              tone: "default" as const,
              title: "En images",
              subtitle: "",
              images: [0, 1, 2, 3, 4, 5].map((n) => placeholder("[Décrivez cette photo]", hue, n + 3)),
            },
          ]
        : []),
      {
        id: "home-faq",
        type: "faq",
        hidden: false,
        tone: "muted",
        title: "Questions fréquentes",
        items: spec.faq.map(([q, a]) => ({ q: f(q), a: f(a) })),
      },
      {
        id: "home-cta",
        type: "cta",
        hidden: false,
        tone: "primary",
        title: f(spec.cta.title),
        text: "",
        cta: { label: spec.cta.label, href: "/contact" },
      },
    ],
  };

  const offerPage: Page = {
    id: "p-offer",
    slug: spec.offer.pageSlug,
    title: spec.offer.pageTitle,
    showInNav: true,
    seo: {
      title: truncate(`${spec.offer.pageTitle} · ${ctx.name}`, 70),
      description: truncate(`${spec.offer.title} de ${ctx.name}${location}.`, 170),
    },
    sections: [
      offerSection(spec, "offer-main", hue, false),
      {
        id: "offer-cta",
        type: "cta",
        hidden: false,
        tone: "primary",
        title: f(spec.cta.title),
        text: "",
        cta: { label: spec.cta.label, href: "/contact" },
      },
    ],
  };

  const contactPage: Page = {
    id: "p-contact",
    slug: "contact",
    title: "Contact",
    showInNav: true,
    seo: {
      title: truncate(`Contact · ${ctx.name}`, 70),
      description: truncate(`Contactez ${ctx.name}${location} : téléphone, e-mail ou formulaire.`, 170),
    },
    sections: [
      {
        id: "contact-main",
        type: "contact",
        hidden: false,
        tone: "default",
        title: "Contactez-nous",
        text: "Écrivez-nous ou appelez-nous : nous vous répondons rapidement.",
        showForm: true,
        showDetails: true,
      },
    ],
  };

  const radius = spec.style === "bold" ? "lg" : spec.style === "editorial" ? "sm" : "md";

  return {
    schemaVersion: 1,
    identity: {
      name: ctx.name,
      tagline: `${spec.label}${location}`,
      sector: ctx.sector,
      language: ctx.language,
      showName: true,
    },
    theme: {
      palette: paletteFrom(primary, background, accent),
      fonts: { heading, body },
      radius,
      density: "normal",
      animation: ctx.animation,
      style: spec.style,
    },
    contact: {
      email: ctx.contact.email,
      phone: ctx.contact.phone,
      whatsapp: ctx.contact.whatsapp,
      address: ctx.contact.address,
      hours: "",
      socials: { facebook: "", instagram: "", linkedin: "", tiktok: "", x: "" },
    },
    pages: [home, offerPage, contactPage],
    seo: {
      siteTitle: truncate(`${ctx.name} · ${spec.label}`, 70),
      description: truncate(f(spec.hero.subtitle), 170),
      keywords: [spec.label, ctx.city, ctx.name].filter(Boolean).map((k) => truncate(k, 40)),
    },
    branding: { showBadge: true },
  };
}

/** Site de démonstration d'un modèle, pour la bibliothèque publique. */
export function demoSite(sector: SectorId, variant = 0): SiteConfig {
  const spec = SECTORS_BY_ID[sector];
  return composeSite({
    name: `${spec.label} Démo`,
    city: "Abidjan",
    sector,
    language: "fr",
    contact: { email: "contact@exemple.com", phone: "", whatsapp: "", address: "" },
    seed: variant * 0x9e3779b1,
    animation: "subtle",
  });
}
