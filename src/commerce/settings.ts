import { z } from "zod";
import { isSafeImageSrc } from "@/site/schema";
import { COUNTRY_CODES, CURRENCY_CODES, isTimeZone } from "./money";

// Réglages d'une boutique, fiches produits et formulaires publics. Tout ce qui
// arrive du navigateur passe par ces schémas avant d'atteindre la base.

const money = z.number().int().min(0).max(2_000_000_000);

/** Champs de base du formulaire de commande : leur identifiant est réservé. */
export const BUILTIN_FIELDS = ["name", "phone", "email", "city", "address", "note"] as const;
export type BuiltinField = (typeof BUILTIN_FIELDS)[number];

export const orderFieldSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]{1,30}$/, "Identifiant de champ invalide"),
  label: z.string().trim().min(1).max(60),
  type: z.enum(["text", "tel", "email", "textarea", "select"]),
  required: z.boolean().default(false),
  enabled: z.boolean().default(true),
  placeholder: z.string().max(80).default(""),
  options: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
});
export type OrderField = z.infer<typeof orderFieldSchema>;

export const DEFAULT_ORDER_FIELDS: OrderField[] = [
  { id: "name", label: "Nom complet", type: "text", required: true, enabled: true, placeholder: "Votre nom et prénom", options: [] },
  { id: "phone", label: "Téléphone", type: "tel", required: true, enabled: true, placeholder: "Numéro joignable (WhatsApp de préférence)", options: [] },
  { id: "city", label: "Ville / commune", type: "text", required: true, enabled: true, placeholder: "", options: [] },
  { id: "address", label: "Adresse de livraison", type: "text", required: false, enabled: true, placeholder: "Quartier, repère…", options: [] },
  { id: "email", label: "E-mail", type: "email", required: false, enabled: false, placeholder: "", options: [] },
  { id: "note", label: "Précisions", type: "textarea", required: false, enabled: false, placeholder: "Taille, couleur, horaire de livraison…", options: [] },
];

const webhookUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(v), "Adresse attendue : https://script.google.com/macros/s/…/exec")
  .default("");

export const storeSettingsSchema = z.object({
  currency: z.enum(CURRENCY_CODES).default("XOF"),
  country: z.enum(COUNTRY_CODES).default("CI"),
  timezone: z.string().max(60).refine(isTimeZone, "Fuseau horaire inconnu").default("Africa/Abidjan"),
  shipping: z
    .object({
      mode: z.enum(["free", "flat", "zones"]).default("free"),
      flatFee: money.default(0),
      zones: z.array(z.object({ name: z.string().trim().min(1).max(60), fee: money })).max(150).default([]),
      /** Livraison offerte à partir de ce montant (après réduction) ; null = jamais. */
      freeAbove: money.nullable().default(null),
      note: z.string().max(300).default(""),
    })
    .default({}),
  orderForm: z
    .object({
      title: z.string().max(80).default("Commander maintenant"),
      subtitle: z.string().max(200).default("Remplissez le formulaire : nous vous contactons pour confirmer votre commande."),
      submitLabel: z.string().trim().min(1).max(40).default("Valider ma commande"),
      successMessage: z.string().max(300).default("Merci ! Votre commande est enregistrée. Nous vous contactons très vite pour la confirmer."),
      fields: z.array(orderFieldSchema).max(15).default(DEFAULT_ORDER_FIELDS),
      /** Bouton « Commander sur WhatsApp » si le site a un numéro WhatsApp. */
      whatsappButton: z.boolean().default(true),
      /** Champ « code promo » visible dans le formulaire. */
      discountField: z.boolean().default(true),
    })
    .default({}),
  pixels: z
    .object({
      metaPixelId: z.string().trim().regex(/^$|^\d{5,20}$/, "Identifiant de pixel Meta : chiffres uniquement").default(""),
      tiktokPixelId: z.string().trim().regex(/^$|^[A-Z0-9]{8,30}$/i, "Identifiant de pixel TikTok invalide").default(""),
      /** Événement « Purchase » envoyé à la commande ou seulement à sa confirmation. */
      metaPurchaseOn: z.enum(["order", "confirmed"]).default("order"),
    })
    .default({}),
  timer: z
    .object({
      enabled: z.boolean().default(false),
      title: z.string().max(80).default("L'offre se termine dans"),
      /** Échéance réelle (ISO 8601). Le compteur disparaît une fois la date passée. */
      endsAt: z.string().datetime({ offset: true }).nullable().default(null),
    })
    .default({}),
  notifications: z
    .object({
      newOrder: z.boolean().default(true),
      /** Adresse de réception ; vide = adresse du propriétaire du site. */
      email: z.string().trim().max(120).refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), "Adresse e-mail invalide").default(""),
    })
    .default({}),
  integrations: z.object({ sheetsWebhookUrl: webhookUrl }).default({}),
  protection: z
    .object({
      /** Numéros refusés (8 derniers chiffres). */
      blockedPhones: z.array(z.string().regex(/^\d{6,8}$/)).max(5000).default([]),
      /** Signale les commandes en double (même numéro, même produit, moins de 24 h). */
      flagDuplicates: z.boolean().default(true),
    })
    .default({}),
});
export type StoreSettings = z.infer<typeof storeSettingsSchema>;

export function defaultStoreSettings(): StoreSettings {
  return storeSettingsSchema.parse({});
}

/** Réglages enregistrés → réglages complets (valeurs par défaut pour les nouveautés). */
export function readStoreSettings(raw: unknown): StoreSettings {
  const parsed = storeSettingsSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : defaultStoreSettings();
}

export const PRODUCT_SLUG = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/;

export const productInputSchema = z
  .object({
    name: z.string().trim().min(1, "Nom obligatoire").max(120),
    slug: z.string().trim().toLowerCase().regex(PRODUCT_SLUG, "Adresse invalide (lettres, chiffres, tirets)").optional(),
    description: z.string().max(5000).default(""),
    price: money,
    compareAtPrice: money.nullable().default(null),
    images: z.array(z.string().trim().max(1000).refine(isSafeImageSrc, "Image non autorisée")).max(10).default([]),
    options: z
      .array(z.object({ name: z.string().trim().min(1).max(40), values: z.array(z.string().trim().min(1).max(40)).min(1).max(30) }))
      .max(3)
      .default([]),
    /** Offres par quantité : « 2 pour 18 000 ». `price` est le prix total du lot. */
    offers: z.array(z.object({ quantity: z.number().int().min(2).max(100), price: money, label: z.string().trim().max(60).default("") })).max(5).default([]),
    stock: z.number().int().min(0).max(10_000_000).nullable().default(null),
    status: z.enum(["active", "draft"]).default("active"),
    category: z.string().trim().max(60).default(""),
  })
  .superRefine((p, ctx) => {
    if (p.compareAtPrice !== null && p.compareAtPrice <= p.price) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["compareAtPrice"], message: "Le prix barré doit être supérieur au prix de vente" });
    }
    const quantities = p.offers.map((o) => o.quantity);
    if (new Set(quantities).size !== quantities.length) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["offers"], message: "Deux offres ont la même quantité" });
    }
  });
export type ProductInput = z.infer<typeof productInputSchema>;

export const discountInputSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9_-]{3,30}$/, "Code : 3 à 30 lettres, chiffres, tirets"),
    type: z.enum(["percent", "fixed"]),
    value: z.number().int().min(1).max(2_000_000_000),
    minTotal: money.default(0),
    maxUses: z.number().int().min(1).max(1_000_000).nullable().default(null),
    startsAt: z.string().datetime({ offset: true }).nullable().default(null),
    endsAt: z.string().datetime({ offset: true }).nullable().default(null),
    active: z.boolean().default(true),
  })
  .superRefine((d, ctx) => {
    if (d.type === "percent" && d.value > 100) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["value"], message: "100 % au maximum" });
    if (d.startsAt && d.endsAt && new Date(d.endsAt) <= new Date(d.startsAt)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["endsAt"], message: "La fin doit suivre le début" });
    }
  });
export type DiscountInput = z.infer<typeof discountInputSchema>;

/** Commande envoyée par un visiteur depuis un site publié. */
export const publicOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.number().int().min(1).max(100),
        options: z.record(z.string().max(40), z.string().max(40)).default({}),
      }),
    )
    .min(1)
    .max(20),
  fields: z.record(z.string().max(30), z.string().max(1000)),
  discountCode: z.string().trim().max(30).default(""),
  /** Pot de miel : rempli uniquement par les robots. */
  website: z.string().max(0).optional(),
  /** Identifiants de navigateur des pixels (facultatifs, pour la déduplication). */
  fbp: z.string().max(200).optional(),
  fbc: z.string().max(300).optional(),
  page: z.string().max(500).optional(),
});
export type PublicOrderInput = z.infer<typeof publicOrderSchema>;

export function slugify(input: string): string {
  return (
    input
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80)
      .replace(/-+$/g, "") || "produit"
  );
}

/** Clé d'un numéro de téléphone : ses 8 derniers chiffres (indépendante de l'indicatif et du 0 initial). */
export function phoneKey(raw: string): string {
  return raw.replace(/\D/g, "").slice(-8);
}
