import { z } from "zod";
import { FONT_IDS, ICON_NAMES, LANGUAGES, SECTOR_IDS } from "./constants";

// ---------------------------------------------------------------------------
// Schéma JSON d'un site. C'est le seul format que le moteur Express produit et
// que le moteur de rendu accepte : l'IA remplit des données, jamais du code.
// ---------------------------------------------------------------------------

/** Liens autorisés : chemins internes, ancres, http(s), mailto, tel. Jamais javascript: ni //hôte. */
export function isSafeHref(value: string): boolean {
  return /^(\/(?!\/)|#|https?:\/\/|mailto:|tel:)/i.test(value.trim());
}

/** Images autorisées : https ou fichier servi par la plateforme. */
export function isSafeImageSrc(value: string): boolean {
  return /^(https:\/\/|\/(?!\/))/i.test(value.trim());
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const text = (max: number) => z.string().max(max);
const optionalText = (max: number) => z.string().max(max).default("");
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Couleur au format #RRGGBB");
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,40}$/);

export const linkSchema = z.object({
  label: text(60),
  href: z.string().max(500).refine(isSafeHref, "Lien non autorisé"),
});

export const imageSchema = z.object({
  src: z.string().max(1000).refine(isSafeImageSrc, "Image non autorisée").optional(),
  alt: optionalText(200),
  placeholder: z
    .object({
      hue: z.number().int().min(0).max(360),
      pattern: z.enum(["waves", "grid", "blob", "stripes"]),
    })
    .optional(),
});

const base = {
  id,
  hidden: z.boolean().default(false),
  tone: z.enum(["default", "muted", "primary", "dark"]).default("default"),
};

export const heroSection = z.object({
  ...base,
  type: z.literal("hero"),
  variant: z.enum(["split", "centered", "banner"]).default("split"),
  eyebrow: optionalText(80),
  title: text(140),
  subtitle: optionalText(400),
  primaryCta: linkSchema.optional(),
  secondaryCta: linkSchema.optional(),
  image: imageSchema.optional(),
});

export const featuresSection = z.object({
  ...base,
  type: z.literal("features"),
  variant: z.enum(["grid", "bento", "list"]).default("grid"),
  title: text(120),
  subtitle: optionalText(300),
  items: z
    .array(z.object({ icon: z.enum(ICON_NAMES), title: text(80), text: text(300) }))
    .min(1)
    .max(12),
});

export const servicesSection = z.object({
  ...base,
  type: z.literal("services"),
  title: text(120),
  subtitle: optionalText(300),
  items: z
    .array(z.object({ title: text(80), text: text(400), price: optionalText(40) }))
    .min(1)
    .max(12),
});

export const aboutSection = z.object({
  ...base,
  type: z.literal("about"),
  title: text(120),
  text: text(2000),
  image: imageSchema.optional(),
  highlights: z.array(text(120)).max(6).default([]),
});

export const gallerySection = z.object({
  ...base,
  type: z.literal("gallery"),
  title: text(120),
  subtitle: optionalText(300),
  images: z.array(imageSchema).min(1).max(24),
});

/** Témoignages : uniquement ceux fournis par le client, jamais générés par l'IA. */
export const testimonialsSection = z.object({
  ...base,
  type: z.literal("testimonials"),
  title: text(120),
  items: z
    .array(z.object({ quote: text(500), author: text(80), role: optionalText(80) }))
    .min(1)
    .max(12),
});

export const pricingSection = z.object({
  ...base,
  type: z.literal("pricing"),
  title: text(120),
  subtitle: optionalText(300),
  plans: z
    .array(
      z.object({
        name: text(60),
        price: text(40),
        period: optionalText(30),
        features: z.array(text(120)).max(12).default([]),
        highlighted: z.boolean().default(false),
        cta: linkSchema.optional(),
      }),
    )
    .min(1)
    .max(6),
});

export const faqSection = z.object({
  ...base,
  type: z.literal("faq"),
  title: text(120),
  items: z
    .array(z.object({ q: text(200), a: text(800) }))
    .min(1)
    .max(20),
});

export const contactSection = z.object({
  ...base,
  type: z.literal("contact"),
  title: text(120),
  text: optionalText(400),
  showForm: z.boolean().default(true),
  showDetails: z.boolean().default(true),
});

export const ctaSection = z.object({
  ...base,
  type: z.literal("cta"),
  title: text(140),
  text: optionalText(300),
  cta: linkSchema,
});

export const teamSection = z.object({
  ...base,
  type: z.literal("team"),
  title: text(120),
  members: z
    .array(z.object({ name: text(80), role: optionalText(80), image: imageSchema.optional() }))
    .min(1)
    .max(24),
});

export const menuSection = z.object({
  ...base,
  type: z.literal("menu"),
  title: text(120),
  categories: z
    .array(
      z.object({
        name: text(60),
        items: z
          .array(z.object({ name: text(80), description: optionalText(200), price: optionalText(30) }))
          .min(1)
          .max(40),
      }),
    )
    .min(1)
    .max(12),
});

export const listingsSection = z.object({
  ...base,
  type: z.literal("listings"),
  title: text(120),
  subtitle: optionalText(300),
  items: z
    .array(
      z.object({
        title: text(100),
        subtitle: optionalText(140),
        price: optionalText(40),
        image: imageSchema.optional(),
        tags: z.array(text(30)).max(6).default([]),
        cta: linkSchema.optional(),
      }),
    )
    .min(1)
    .max(24),
});

/** Chiffres clés : uniquement ceux fournis par le client, jamais inventés. */
export const statsSection = z.object({
  ...base,
  type: z.literal("stats"),
  title: optionalText(120),
  items: z
    .array(z.object({ value: text(30), label: text(80) }))
    .min(1)
    .max(8),
});

export const textSection = z.object({
  ...base,
  type: z.literal("text"),
  title: optionalText(120),
  body: text(5000),
});

/** Produits de la boutique (catalogue géré dans l'espace « Boutique », pas dans le site). */
export const productsSection = z.object({
  ...base,
  type: z.literal("products"),
  title: optionalText(120),
  subtitle: optionalText(300),
  /** Filtre par catégorie ("" = tous les produits en vente). */
  category: optionalText(60),
  limit: z.number().int().min(1).max(48).default(12),
  layout: z.enum(["grid", "list"]).default("grid"),
});

export const sectionSchema = z.discriminatedUnion("type", [
  heroSection,
  featuresSection,
  servicesSection,
  aboutSection,
  gallerySection,
  testimonialsSection,
  pricingSection,
  faqSection,
  contactSection,
  ctaSection,
  teamSection,
  menuSection,
  listingsSection,
  statsSection,
  textSection,
  productsSection,
]);

export const pageSchema = z.object({
  id,
  /** "" pour la page d'accueil. */
  slug: z.string().regex(/^$|^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/, "Adresse de page invalide"),
  title: text(60),
  showInNav: z.boolean().default(true),
  seo: z.object({ title: text(70), description: text(170) }),
  sections: z.array(sectionSchema).max(30),
});

export const paletteSchema = z.object({
  primary: hexColor,
  onPrimary: hexColor,
  background: hexColor,
  surface: hexColor,
  text: hexColor,
  muted: hexColor,
  accent: hexColor,
});

export const themeSchema = z.object({
  palette: paletteSchema,
  fonts: z.object({ heading: z.enum(FONT_IDS), body: z.enum(FONT_IDS) }),
  radius: z.enum(["none", "sm", "md", "lg"]).default("md"),
  density: z.enum(["compact", "normal", "airy"]).default("normal"),
  animation: z.enum(["none", "subtle", "premium"]).default("subtle"),
  style: z.enum(["minimal", "editorial", "bold"]).default("minimal"),
});

const socialUrl = z
  .string()
  .max(300)
  .refine((v) => v === "" || /^https:\/\//i.test(v), "Lien https attendu")
  .default("");

export const siteSchema = z
  .object({
    schemaVersion: z.literal(1),
    identity: z.object({
      name: text(80).min(1),
      tagline: optionalText(160),
      sector: z.enum(SECTOR_IDS),
      language: z.enum(LANGUAGES),
      logo: imageSchema.optional(),
      /** Nom affiché à côté du logo ; à désactiver si le logo contient déjà le nom. */
      showName: z.boolean().default(true),
    }),
    theme: themeSchema,
    contact: z.object({
      email: z
        .string()
        .max(120)
        .refine((v) => v === "" || EMAIL.test(v), "Adresse e-mail invalide")
        .default(""),
      phone: optionalText(40),
      whatsapp: optionalText(40),
      address: optionalText(200),
      hours: optionalText(200),
      socials: z
        .object({
          facebook: socialUrl,
          instagram: socialUrl,
          linkedin: socialUrl,
          tiktok: socialUrl,
          x: socialUrl,
        })
        .default({}),
    }),
    pages: z.array(pageSchema).min(1).max(20),
    seo: z.object({
      siteTitle: text(70),
      description: text(170),
      keywords: z.array(text(40)).max(12).default([]),
    }),
    branding: z.object({ showBadge: z.boolean().default(true) }).default({}),
  })
  .superRefine((site, ctx) => {
    const slugs = site.pages.map((p) => p.slug);
    if (!slugs.includes("")) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["pages"], message: "Une page d'accueil est obligatoire" });
    }
    if (new Set(slugs).size !== slugs.length) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["pages"], message: "Deux pages ont la même adresse" });
    }
    const ids = site.pages.flatMap((p) => [p.id, ...p.sections.map((s) => s.id)]);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["pages"], message: "Identifiants en double" });
    }
  });

export type SiteConfig = z.infer<typeof siteSchema>;
export type Page = z.infer<typeof pageSchema>;
export type Section = z.infer<typeof sectionSchema>;
export type Theme = z.infer<typeof themeSchema>;
export type Palette = z.infer<typeof paletteSchema>;
export type Link = z.infer<typeof linkSchema>;
export type Image = z.infer<typeof imageSchema>;
export type SectionOf<T extends Section["type"]> = Extract<Section, { type: T }>;

export function parseSite(input: unknown): SiteConfig {
  return siteSchema.parse(input);
}

export function safeParseSite(input: unknown) {
  return siteSchema.safeParse(input);
}

/** Page par adresse ("" = accueil). */
export function findPage(site: SiteConfig, slug: string): Page | undefined {
  return site.pages.find((p) => p.slug === slug);
}
