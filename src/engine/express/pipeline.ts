import type { AIClient } from "@/ai/client";
import type { AICallRecord } from "@/ai/types";
import { ensureReadable } from "@/site/color";
import type { Language, SectorId } from "@/site/constants";
import { siteSchema, type Image, type SiteConfig } from "@/site/schema";
import { composeSite, hashString, SECTORS_BY_ID } from "@/templates";
import { analyzePrompt, type PromptAnalysis } from "./analyze";
import { rewritePage } from "./copy";

// Moteur Express : prompt → analyse → modèle → squelette affiché → textes par l'IA
// (pages en parallèle) → vérification. Chaque étape émet un événement pour
// l'affichage progressif, et les temps sont mesurés pour le suivi P50/P95.

export interface ExpressInput {
  prompt: string;
  sector?: SectorId;
  name?: string;
  language?: Language;
  style?: "minimal" | "premium";
  logo?: Image;
  contact?: Partial<PromptAnalysis["contact"]>;
}

export type ExpressStage = "analyse" | "modele" | "squelette" | "textes" | "verification";

export type ExpressEvent =
  | { type: "stage"; stage: ExpressStage; label: string; atMs: number }
  | { type: "preview"; site: SiteConfig; partial: boolean; atMs: number }
  | { type: "done"; site: SiteConfig; metrics: ExpressMetrics }
  | { type: "error"; message: string; atMs: number };

export interface ExpressMetrics {
  firstEventMs: number;
  firstPreviewMs: number;
  completeMs: number;
  provider: string;
  simulated: boolean;
  /** Vrai si au moins une page a gardé ses textes de modèle (IA en échec ou trop lente). */
  degraded: boolean;
  sector: SectorId;
  sectorConfidence: number;
  calls: AICallRecord[];
  costUsd: number | null;
}

const STAGE_LABELS: Record<ExpressStage, string> = {
  analyse: "Analyse de votre demande",
  modele: "Choix du modèle et du style",
  squelette: "Mise en page",
  textes: "Rédaction des textes",
  verification: "Vérifications finales",
};

export async function runExpress(
  input: ExpressInput,
  ai: AIClient,
  emit: (event: ExpressEvent) => void = () => {},
  now: () => number = () => performance.now(),
): Promise<{ site: SiteConfig; analysis: PromptAnalysis; metrics: ExpressMetrics }> {
  const t0 = now();
  const at = () => Math.round(now() - t0);
  const calls: AICallRecord[] = [];
  let firstEventMs = -1;
  let firstPreviewMs = -1;

  const stage = (s: ExpressStage) => {
    const atMs = at();
    if (firstEventMs < 0) firstEventMs = atMs;
    emit({ type: "stage", stage: s, label: STAGE_LABELS[s], atMs });
  };
  const preview = (site: SiteConfig, partial: boolean) => {
    const atMs = at();
    if (firstPreviewMs < 0) firstPreviewMs = atMs;
    emit({ type: "preview", site, partial, atMs });
  };

  stage("analyse");
  const { analysis, call } = await analyzePrompt(
    input.prompt,
    { sector: input.sector, name: input.name, language: input.language, style: input.style },
    ai,
  );
  if (call) calls.push(call);
  const contact = { ...analysis.contact, ...Object.fromEntries(Object.entries(input.contact ?? {}).filter(([, v]) => v)) };

  stage("modele");
  let site = composeSite({
    name: analysis.name,
    city: analysis.city,
    sector: analysis.sector,
    language: analysis.language,
    contact: { email: contact.email ?? "", phone: contact.phone ?? "", whatsapp: contact.whatsapp ?? "", address: contact.address ?? "" },
    seed: hashString(`${input.prompt}|${analysis.name}`),
    animation: analysis.style === "premium" ? "premium" : "subtle",
    colors: analysis.colors,
  });
  if (input.logo) site.identity.logo = input.logo;

  stage("squelette");
  preview(site, true);

  stage("textes");
  const spec = SECTORS_BY_ID[analysis.sector];
  const ctx = {
    prompt: input.prompt,
    siteName: analysis.name,
    sectorLabel: spec.label,
    city: analysis.city,
    language: analysis.language,
  };
  // Les pages sont indépendantes : leurs textes sont rédigés en parallèle,
  // et chaque page terminée est affichée sans attendre les autres.
  const pages = [...site.pages];
  await Promise.all(
    site.pages.map(async (page, index) => {
      const result = await rewritePage(page, ctx, ai);
      calls.push(result.call);
      pages[index] = result.page;
      site = { ...site, pages: [...pages] };
      preview(site, true);
    }),
  );

  stage("verification");
  const home = site.pages.find((p) => p.slug === "");
  site = siteSchema.parse({
    ...site,
    theme: { ...site.theme, palette: ensureReadable(site.theme.palette) },
    seo: home ? { ...site.seo, description: home.seo.description || site.seo.description } : site.seo,
  });
  preview(site, false);

  const costs = calls.map((c) => c.costUsd);
  const metrics: ExpressMetrics = {
    firstEventMs,
    firstPreviewMs,
    completeMs: at(),
    provider: ai.config.provider,
    simulated: ai.isSimulated,
    degraded: !ai.isSimulated && calls.some((c) => c.task === "copy" && c.fallbackUsed),
    sector: analysis.sector,
    sectorConfidence: analysis.confidence,
    calls,
    costUsd: costs.some((c) => c === null) ? null : costs.reduce<number>((sum, c) => sum + (c ?? 0), 0),
  };
  emit({ type: "done", site, metrics });
  return { site, analysis, metrics };
}
