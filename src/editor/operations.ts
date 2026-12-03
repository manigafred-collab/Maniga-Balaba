import { z } from "zod";
import { ensureReadable } from "@/site/color";
import { FONT_IDS, SECTION_TYPES, type SectionType } from "@/site/constants";
import { imageSchema, siteSchema, type Page, type Section, type SiteConfig } from "@/site/schema";
import { defaultPage, defaultSection, type PageTemplate } from "./defaults";

// Opérations d'édition. L'éditeur visuel et l'assistant IA passent tous deux par
// ces opérations : une modification est toujours ciblée, validée et réversible.

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const idRef = z.string().min(1).max(40);

export const editOpSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("setText"), pageId: idRef, sectionId: idRef, path: z.string().min(1).max(80), value: z.string().max(5000) }),
  z.object({
    op: z.literal("setPalette"),
    colors: z
      .object({ primary: hex, onPrimary: hex, background: hex, surface: hex, text: hex, muted: hex, accent: hex })
      .partial(),
  }),
  z.object({ op: z.literal("setFonts"), heading: z.enum(FONT_IDS).optional(), body: z.enum(FONT_IDS).optional() }),
  z.object({
    op: z.literal("setTheme"),
    radius: z.enum(["none", "sm", "md", "lg"]).optional(),
    density: z.enum(["compact", "normal", "airy"]).optional(),
    animation: z.enum(["none", "subtle", "premium"]).optional(),
    style: z.enum(["minimal", "editorial", "bold"]).optional(),
  }),
  z.object({
    op: z.literal("setSectionProps"),
    pageId: idRef,
    sectionId: idRef,
    tone: z.enum(["default", "muted", "primary", "dark"]).optional(),
    variant: z.string().max(20).optional(),
    hidden: z.boolean().optional(),
  }),
  z.object({ op: z.literal("setFlag"), pageId: idRef, sectionId: idRef, path: z.string().min(1).max(80), value: z.boolean() }),
  z.object({ op: z.literal("setImage"), pageId: idRef, sectionId: idRef, path: z.string().min(1).max(80), image: imageSchema }),
  z.object({ op: z.literal("moveSection"), pageId: idRef, sectionId: idRef, direction: z.enum(["up", "down"]) }),
  z.object({ op: z.literal("addSection"), pageId: idRef, sectionType: z.enum(SECTION_TYPES), afterSectionId: idRef.nullable().optional() }),
  z.object({ op: z.literal("removeSection"), pageId: idRef, sectionId: idRef, destructive: z.boolean().optional() }),
  z.object({ op: z.literal("duplicateSection"), pageId: idRef, sectionId: idRef }),
  z.object({ op: z.literal("addItem"), pageId: idRef, sectionId: idRef, listPath: z.string().min(1).max(60) }),
  z.object({ op: z.literal("removeItem"), pageId: idRef, sectionId: idRef, listPath: z.string().min(1).max(60), index: z.number().int().min(0), destructive: z.boolean().optional() }),
  z.object({
    op: z.literal("addPage"),
    title: z.string().min(1).max(60),
    slug: z.string().max(60).optional(),
    template: z.enum(["blank", "contact", "about", "services", "gallery", "faq", "pricing"]).default("blank"),
  }),
  z.object({ op: z.literal("removePage"), pageId: idRef, destructive: z.boolean().optional() }),
  z.object({ op: z.literal("renamePage"), pageId: idRef, title: z.string().min(1).max(60), slug: z.string().max(60).optional(), showInNav: z.boolean().optional() }),
  z.object({ op: z.literal("setSeo"), pageId: idRef.optional(), title: z.string().max(70).optional(), description: z.string().max(170).optional() }),
  z.object({
    op: z.literal("setIdentity"),
    name: z.string().min(1).max(80).optional(),
    tagline: z.string().max(160).optional(),
    logo: imageSchema.nullable().optional(),
    showName: z.boolean().optional(),
  }),
  z.object({
    op: z.literal("setContact"),
    email: z.string().max(120).optional(),
    phone: z.string().max(40).optional(),
    whatsapp: z.string().max(40).optional(),
    address: z.string().max(200).optional(),
    hours: z.string().max(200).optional(),
  }),
  z.object({ op: z.literal("setBranding"), showBadge: z.boolean() }),
]);

export type EditOp = z.infer<typeof editOpSchema>;

const DESTRUCTIVE = new Set(["removeSection", "removePage", "removeItem"]);

export function isDestructive(op: EditOp): boolean {
  return DESTRUCTIVE.has(op.op);
}

export class EditError extends Error {}

const PROTECTED_KEYS = new Set(["id", "type", "__proto__", "constructor", "prototype"]);

function findPage(site: SiteConfig, pageId: string): Page {
  const page = site.pages.find((p) => p.id === pageId);
  if (!page) throw new EditError(`Page introuvable : ${pageId}`);
  return page;
}

function findSection(page: Page, sectionId: string): { section: Section; index: number } {
  const index = page.sections.findIndex((s) => s.id === sectionId);
  if (index < 0) throw new EditError(`Section introuvable : ${sectionId}`);
  return { section: page.sections[index], index };
}

/** Résout un chemin "items.1.text" dans un objet ; refuse les clés protégées. */
function resolvePath(root: unknown, path: string): { parent: Record<string, unknown> | unknown[]; key: string } {
  const keys = path.split(".");
  if (keys.some((k) => PROTECTED_KEYS.has(k) || k === "")) throw new EditError(`Chemin non autorisé : ${path}`);
  let node: unknown = root;
  for (const k of keys.slice(0, -1)) {
    if (node === null || typeof node !== "object") throw new EditError(`Chemin invalide : ${path}`);
    node = (node as Record<string, unknown>)[k];
  }
  if (node === null || typeof node !== "object") throw new EditError(`Chemin invalide : ${path}`);
  return { parent: node as Record<string, unknown>, key: keys[keys.length - 1] };
}

/** Prochain identifiant libre pour un préfixe. */
export function uniqueId(site: SiteConfig, prefix: string): string {
  const used = new Set(site.pages.flatMap((p) => [p.id, ...p.sections.map((s) => s.id)]));
  let n = 1;
  while (used.has(`${prefix}-${n}`)) n++;
  return `${prefix}-${n}`;
}

export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

function applyOne(site: SiteConfig, op: EditOp): void {
  switch (op.op) {
    case "setText": {
      const { section } = findSection(findPage(site, op.pageId), op.sectionId);
      const { parent, key } = resolvePath(section, op.path);
      const current = (parent as Record<string, unknown>)[key];
      if (typeof current !== "string" && current !== undefined) throw new EditError(`Ce champ n'est pas un texte : ${op.path}`);
      (parent as Record<string, unknown>)[key] = op.value;
      return;
    }
    case "setPalette":
      site.theme.palette = ensureReadable({ ...site.theme.palette, ...op.colors });
      return;
    case "setFonts":
      if (op.heading) site.theme.fonts.heading = op.heading;
      if (op.body) site.theme.fonts.body = op.body;
      return;
    case "setTheme": {
      const { op: _op, ...rest } = op;
      site.theme = { ...site.theme, ...Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)) };
      return;
    }
    case "setSectionProps": {
      const { section } = findSection(findPage(site, op.pageId), op.sectionId);
      const s = section as Record<string, unknown>;
      if (op.tone) s.tone = op.tone;
      if (op.hidden !== undefined) s.hidden = op.hidden;
      if (op.variant !== undefined && "variant" in s) s.variant = op.variant;
      return;
    }
    case "setFlag": {
      const { section } = findSection(findPage(site, op.pageId), op.sectionId);
      const { parent, key } = resolvePath(section, op.path);
      if (typeof (parent as Record<string, unknown>)[key] !== "boolean") throw new EditError(`Ce champ n'est pas une option : ${op.path}`);
      (parent as Record<string, unknown>)[key] = op.value;
      return;
    }
    case "setImage": {
      const { section } = findSection(findPage(site, op.pageId), op.sectionId);
      const { parent, key } = resolvePath(section, op.path);
      (parent as Record<string, unknown>)[key] = op.image;
      return;
    }
    case "moveSection": {
      const page = findPage(site, op.pageId);
      const { index } = findSection(page, op.sectionId);
      const target = op.direction === "up" ? index - 1 : index + 1;
      if (target < 0 || target >= page.sections.length) return;
      const [moved] = page.sections.splice(index, 1);
      page.sections.splice(target, 0, moved);
      return;
    }
    case "addSection": {
      const page = findPage(site, op.pageId);
      const section = defaultSection(op.sectionType as SectionType, uniqueId(site, op.sectionType));
      const after = op.afterSectionId ? page.sections.findIndex((s) => s.id === op.afterSectionId) : -1;
      if (op.afterSectionId && after >= 0) page.sections.splice(after + 1, 0, section);
      else page.sections.push(section);
      return;
    }
    case "removeSection": {
      const page = findPage(site, op.pageId);
      const { index } = findSection(page, op.sectionId);
      page.sections.splice(index, 1);
      return;
    }
    case "duplicateSection": {
      const page = findPage(site, op.pageId);
      const { section, index } = findSection(page, op.sectionId);
      const copy = structuredClone(section);
      copy.id = uniqueId(site, section.type);
      page.sections.splice(index + 1, 0, copy);
      return;
    }
    case "addItem": {
      const { section } = findSection(findPage(site, op.pageId), op.sectionId);
      const { parent, key } = resolvePath(section, op.listPath);
      const list = (parent as Record<string, unknown>)[key];
      if (!Array.isArray(list)) throw new EditError(`Liste introuvable : ${op.listPath}`);
      // Liste vide : seules les listes de textes (points clés, étiquettes) peuvent démarrer ainsi.
      list.push(list.length ? structuredClone(list[list.length - 1]) : "");
      return;
    }
    case "removeItem": {
      const { section } = findSection(findPage(site, op.pageId), op.sectionId);
      const { parent, key } = resolvePath(section, op.listPath);
      const list = (parent as Record<string, unknown>)[key];
      if (!Array.isArray(list) || op.index >= list.length) throw new EditError(`Élément introuvable : ${op.listPath}.${op.index}`);
      // Les listes de textes (points clés, étiquettes) peuvent être vidées ; les autres gardent un élément.
      if (list.length === 1 && typeof list[0] !== "string") throw new EditError("Une liste doit garder au moins un élément : supprimez plutôt la section.");
      list.splice(op.index, 1);
      return;
    }
    case "addPage": {
      if (site.pages.length >= 20) throw new EditError("20 pages au maximum");
      let slug = slugify(op.slug || op.title) || "page";
      const taken = new Set(site.pages.map((p) => p.slug));
      let n = 2;
      const baseSlug = slug;
      while (taken.has(slug)) slug = `${baseSlug}-${n++}`;
      const used = new Set(site.pages.flatMap((p) => [p.id, ...p.sections.map((s) => s.id)]));
      const nextId = (prefix: string) => {
        let i = 1;
        while (used.has(`${prefix}-${i}`)) i++;
        used.add(`${prefix}-${i}`);
        return `${prefix}-${i}`;
      };
      site.pages.push(defaultPage(op.template as PageTemplate, nextId("page"), slug, op.title, nextId));
      return;
    }
    case "removePage": {
      const page = findPage(site, op.pageId);
      if (page.slug === "") throw new EditError("La page d'accueil ne peut pas être supprimée");
      site.pages = site.pages.filter((p) => p.id !== op.pageId);
      return;
    }
    case "renamePage": {
      const page = findPage(site, op.pageId);
      page.title = op.title;
      if (op.showInNav !== undefined) page.showInNav = op.showInNav;
      if (op.slug !== undefined && page.slug !== "") {
        const slug = slugify(op.slug);
        if (!slug || site.pages.some((p) => p.id !== page.id && p.slug === slug)) throw new EditError("Adresse de page déjà utilisée ou invalide");
        page.slug = slug;
      }
      return;
    }
    case "setSeo": {
      const target = op.pageId ? findPage(site, op.pageId).seo : null;
      if (target) {
        if (op.title !== undefined) target.title = op.title;
        if (op.description !== undefined) target.description = op.description;
      } else {
        if (op.title !== undefined) site.seo.siteTitle = op.title;
        if (op.description !== undefined) site.seo.description = op.description;
      }
      return;
    }
    case "setIdentity":
      if (op.name !== undefined) site.identity.name = op.name;
      if (op.tagline !== undefined) site.identity.tagline = op.tagline;
      if (op.logo === null) delete site.identity.logo;
      else if (op.logo) site.identity.logo = op.logo;
      if (op.showName !== undefined) site.identity.showName = op.showName;
      return;
    case "setContact": {
      const { op: _op, ...rest } = op;
      site.contact = { ...site.contact, ...Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)) };
      return;
    }
    case "setBranding":
      site.branding.showBadge = op.showBadge;
      return;
  }
}

export type ApplyResult = { ok: true; site: SiteConfig } | { ok: false; error: string; site: SiteConfig };

/**
 * Applique des opérations sur une copie. Si une opération échoue ou si le site
 * obtenu n'est plus valide, rien n'est appliqué : l'original est rendu intact.
 */
export function applyOps(site: SiteConfig, ops: EditOp[]): ApplyResult {
  const draft = structuredClone(site);
  try {
    for (const op of ops) applyOne(draft, editOpSchema.parse(op));
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Opération invalide", site };
  }
  const parsed = siteSchema.safeParse(draft);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: `${issue.path.join(".")} : ${issue.message}`, site };
  }
  return { ok: true, site: parsed.data };
}
