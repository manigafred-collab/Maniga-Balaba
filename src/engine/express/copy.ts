import { z } from "zod";
import { asData, COPY_SYSTEM } from "@/ai/prompts";
import type { AIClient } from "@/ai/client";
import type { AICallRecord } from "@/ai/types";
import { pageSchema, type Page } from "@/site/schema";
import { introducedClaim } from "../claims";

// Réécriture des textes par l'IA, page par page. Le modèle ne voit et ne renvoie
// que des textes indexés par chemin : il ne peut pas changer la structure du site,
// les liens, les images ni les prix.

/** Champs texte que l'IA peut réécrire, avec leur longueur maximale. */
const REWRITABLE: Record<string, number> = {
  eyebrow: 80,
  title: 120,
  subtitle: 300,
  text: 400,
  body: 3000,
  label: 40,
  q: 200,
  a: 700,
  description: 200,
  name: 80,
};

/** Champs jamais transmis : prix, liens, médias, identifiants, témoignages. */
const FROZEN = new Set(["price", "href", "src", "alt", "id", "icon", "type", "variant", "tone", "quote", "author", "role", "value", "period", "category", "layout"]);

/** Sections que l'IA ne réécrit pas (contenu propre au client). */
const CLIENT_OWNED = new Set(["testimonials", "stats", "team", "pricing"]);

export function extractTexts(page: Page): Record<string, { text: string; max: number }> {
  const out: Record<string, { text: string; max: number }> = {
    "seo.title": { text: page.seo.title, max: 60 },
    "seo.description": { text: page.seo.description, max: 155 },
  };
  const walk = (value: unknown, path: string, key: string) => {
    if (typeof value === "string") {
      const max = REWRITABLE[key];
      if (max && value.trim()) out[path] = { text: value, max };
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((v, i) => walk(v, `${path}.${i}`, key));
      return;
    }
    if (value && typeof value === "object") {
      for (const [k, v] of Object.entries(value)) {
        if (!FROZEN.has(k)) walk(v, path ? `${path}.${k}` : k, k);
      }
    }
  };
  page.sections.forEach((section, i) => {
    if (!CLIENT_OWNED.has(section.type)) walk(section, `sections.${i}`, "");
  });
  return out;
}

/**
 * Applique les textes réécrits sur une copie de la page ; ignore les chemins
 * inconnus et garde le texte d'origine si la réécriture invente un chiffre,
 * une distinction ou une garantie que le client n'a pas fournis (`source`).
 */
export function applyTexts(page: Page, texts: Record<string, string>, allowed: Record<string, { max: number; text?: string }>, source = ""): Page {
  const next = structuredClone(page) as Page;
  for (const [path, value] of Object.entries(texts)) {
    const rule = allowed[path];
    if (!rule || typeof value !== "string") continue;
    const clean = value.replace(/[\u0000-\u0008\u000b-\u001f]/g, "").trim();
    if (!clean) continue;
    const keys = path.split(".");
    let target: Record<string, unknown> = next as unknown as Record<string, unknown>;
    for (const k of keys.slice(0, -1)) {
      const child = target[k];
      if (!child || typeof child !== "object") {
        target = {};
        break;
      }
      target = child as Record<string, unknown>;
    }
    const last = keys[keys.length - 1];
    const before = target[last];
    if (typeof before !== "string") continue;
    if (introducedClaim(before, clean, source)) continue;
    target[last] = clean.slice(0, rule.max);
  }
  return next;
}

const copySchema = z.object({ texts: z.record(z.string(), z.string()) });

export interface CopyContext {
  prompt: string;
  siteName: string;
  sectorLabel: string;
  city: string;
  language: "fr" | "en";
}

export async function rewritePage(
  page: Page,
  ctx: CopyContext,
  ai: AIClient,
): Promise<{ page: Page; call: AICallRecord }> {
  const fields = extractTexts(page);
  const source = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v.text]));
  const limits = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v.max]));

  const { data, record } = await ai.generateJSON({
    task: "copy",
    system: COPY_SYSTEM,
    user: [
      `Entreprise : ${ctx.siteName}. Secteur : ${ctx.sectorLabel}. Ville : ${ctx.city || "non précisée"}.`,
      `Langue : ${ctx.language === "en" ? "anglais" : "français"}. Page : ${page.title}.`,
      asData("demande_client", ctx.prompt),
      asData("textes", JSON.stringify(source)),
      asData("limites", JSON.stringify(limits)),
    ].join("\n"),
    schema: copySchema,
    maxTokens: 2500,
    timeoutMs: 45_000,
    fallback: () => ({ texts: source }),
  });

  const merged = applyTexts(page, data.texts, fields, `${ctx.prompt}\n${ctx.siteName}\n${ctx.city}`);
  const valid = pageSchema.safeParse(merged);
  return { page: valid.success ? valid.data : page, call: record };
}
