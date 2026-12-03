import { z } from "zod";
import type { AIClient } from "@/ai/client";
import { asData, EDIT_SYSTEM } from "@/ai/prompts";
import type { AICallRecord } from "@/ai/types";
import type { SiteConfig } from "@/site/schema";
import { introducedClaim } from "@/engine/claims";
import { interpretRequest, type EditProposal } from "./intents";
import { applyOps, editOpSchema, isDestructive } from "./operations";

// Modification par conversation : l'IA propose des opérations, jamais un site
// entier. La proposition est appliquée sur une copie pour l'aperçu ; elle n'est
// enregistrée que si l'utilisateur l'accepte.

const proposalSchema = z.object({
  summary: z.string().max(400),
  operations: z.array(editOpSchema).max(40),
});

const OPS_HELP = `Opérations disponibles (champ "op") :
setText{pageId,sectionId,path,value} · setPalette{colors:{primary,onPrimary,background,surface,text,muted,accent en #RRGGBB}} ·
setFonts{heading,body parmi inter,manrope,dm-sans,space-grotesk,outfit,sora,poppins,montserrat,playfair,fraunces,cormorant,lora,libre-baskerville,archivo} ·
setTheme{radius:none|sm|md|lg, density:compact|normal|airy, animation:none|subtle|premium, style:minimal|editorial|bold} ·
setSectionProps{pageId,sectionId,tone:default|muted|primary|dark,hidden} · moveSection{pageId,sectionId,direction:up|down} ·
addSection{pageId,sectionType:hero|features|services|about|gallery|testimonials|pricing|faq|contact|cta|team|menu|listings|stats|text|products,afterSectionId} ·
removeSection{pageId,sectionId,destructive:true} · duplicateSection{pageId,sectionId} ·
addPage{title,template:blank|contact|about|services|gallery|faq|pricing} · removePage{pageId,destructive:true} · renamePage{pageId,title} ·
setSeo{pageId?,title,description} · setContact{email,phone,whatsapp,address,hours}.
Le "path" de setText désigne un champ texte de la section, par exemple "title", "subtitle", "items.0.text".`;

/** Vue compacte du site pour le modèle : la page courante en entier, les autres en résumé. */
export function siteDigest(site: SiteConfig, currentPageId: string): string {
  const pages = site.pages.map((p) =>
    p.id === currentPageId
      ? { id: p.id, slug: p.slug, title: p.title, current: true, sections: p.sections }
      : { id: p.id, slug: p.slug, title: p.title, sections: p.sections.map((s) => ({ id: s.id, type: s.type })) },
  );
  return JSON.stringify({ identity: site.identity, theme: site.theme, pages }).slice(0, 24000);
}

export interface EditResult {
  proposal: EditProposal;
  preview: SiteConfig | null;
  destructive: boolean;
  error?: string;
  call: AICallRecord;
}

export async function proposeEdit(
  site: SiteConfig,
  request: string,
  currentPageId: string,
  ai: AIClient,
): Promise<EditResult> {
  const page = site.pages.find((p) => p.id === currentPageId) ?? site.pages[0];
  const local = () => interpretRequest(request, site, page);

  const { data, record } = await ai.generateJSON({
    task: "edit",
    system: EDIT_SYSTEM,
    user: [OPS_HELP, `Page affichée : ${page.id}.`, asData("site_actuel", siteDigest(site, page.id)), asData("demande_client", request)].join("\n"),
    schema: proposalSchema,
    maxTokens: 3000,
    timeoutMs: 45_000,
    fallback: local,
  });

  const proposal: EditProposal = { ...data, needsAI: ai.isSimulated ? local().needsAI : false };
  // Les textes proposés par l'IA ne peuvent pas inventer de chiffres, d'avis ni de garanties.
  const rejected: string[] = [];
  proposal.operations = proposal.operations.filter((op) => {
    if (op.op !== "setText") return true;
    const section = site.pages.find((p) => p.id === op.pageId)?.sections.find((s) => s.id === op.sectionId);
    if (section && (section.type === "testimonials" || section.type === "stats") && !request.includes(op.value.trim())) {
      rejected.push("avis ou chiffres clés non fournis");
      return false;
    }
    const before = String(op.path.split(".").reduce<unknown>((n, k) => (n && typeof n === "object" ? (n as Record<string, unknown>)[k] : undefined), section) ?? "");
    const reason = introducedClaim(before, op.value, request);
    if (reason) rejected.push(reason);
    return !reason;
  });
  if (rejected.length) {
    proposal.summary = `${proposal.summary}\nCertains textes n'ont pas été repris (${[...new Set(rejected)].join(", ")}) : indiquez ces informations vous-même si elles sont exactes.`;
  }
  if (proposal.operations.length === 0) {
    return { proposal, preview: null, destructive: false, call: record };
  }
  const applied = applyOps(site, proposal.operations);
  if (!applied.ok) {
    return { proposal: { summary: `La modification n'a pas pu être appliquée : ${applied.error}`, operations: [] }, preview: null, destructive: false, error: applied.error, call: record };
  }
  return { proposal, preview: applied.site, destructive: proposal.operations.some(isDestructive), call: record };
}
