import { aiClientFromEnv, type AIClient } from "@/ai/client";
import { CREDIT_COSTS } from "@/config/plans";
import { proposeEdit } from "@/editor/ai-edit";
import { runExpress, type ExpressEvent, type ExpressInput } from "@/engine/express/pipeline";
import { HttpError } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireMembership, requireProject } from "@/server/auth/guard";
import { getRepo } from "@/server/db";
import type { User } from "@/server/db/types";
import { assertAIBudget } from "./ai-budget";
import { audit } from "./audit";
import { assertCanCreateProject, refundCredits, spendCredits } from "./billing";
import { validateSite } from "./projects";

let sharedClient: AIClient | null = null;
export function aiClient(): AIClient {
  sharedClient ??= aiClientFromEnv();
  return sharedClient;
}
export function setAIClient(client: AIClient | null): void {
  sharedClient = client;
}

/**
 * Génération Express complète : contrôles (débit, quotas, crédits), exécution
 * avec événements, enregistrement du projet et de sa première version, mesures.
 * Les crédits sont rendus si la génération échoue.
 */
export async function generateSite(
  user: User,
  workspaceId: string,
  input: ExpressInput,
  emit: (event: ExpressEvent | { type: "saved"; projectId: string }) => void,
) {
  await requireMembership(workspaceId, user.id, "editor");
  enforceRateLimit(`generate:${user.id}`, 6, 60_000);
  await assertCanCreateProject(workspaceId);

  const repo = await getRepo();
  const ai = aiClient();
  await assertAIBudget(ai.isSimulated);
  const job = await repo.createJob({ workspaceId, projectId: null, userId: user.id, kind: "express", prompt: input.prompt });
  await spendCredits(workspaceId, CREDIT_COSTS.expressGeneration, "generation", job.id);

  try {
    const result = await runExpress(input, ai, emit);
    const project = await repo.createProject({
      workspaceId,
      name: result.site.identity.name,
      sector: result.site.identity.sector,
      config: result.site,
      createdBy: user.id,
    });
    await repo.createVersion({ projectId: project.id, config: result.site, label: "Génération initiale", source: "generation", createdBy: user.id });
    await repo.setJobProject(job.id, project.id);
    await repo.recordAICalls(result.metrics.calls.map((c) => ({ ...c, jobId: job.id, workspaceId })));
    await repo.finishJob(job.id, "succeeded", result.metrics);
    await audit({ action: "project.generated", targetType: "project", targetId: project.id, workspaceId, userId: user.id, meta: { sector: result.metrics.sector, completeMs: result.metrics.completeMs, simulated: result.metrics.simulated } });
    emit({ type: "saved", projectId: project.id });
    return { project, metrics: result.metrics };
  } catch (error) {
    await refundCredits(workspaceId, CREDIT_COSTS.expressGeneration, job.id);
    await repo.finishJob(job.id, "failed", null, error instanceof Error ? error.message.slice(0, 500) : "Erreur inconnue");
    throw error instanceof HttpError ? error : new HttpError(500, "La génération a échoué. Vos crédits ont été rendus.");
  }
}

/** Modification par conversation : proposition à prévisualiser, jamais appliquée d'office. */
export async function chatEdit(user: User, projectId: string, request: string, currentPageId: string, baseSite: unknown) {
  const { project } = await requireProject(projectId, user.id, "editor");
  enforceRateLimit(`chat:${user.id}`, 20, 60_000);
  const repo = await getRepo();
  const ai = aiClient();
  await assertAIBudget(ai.isSimulated);
  const job = await repo.createJob({ workspaceId: project.workspaceId, projectId: project.id, userId: user.id, kind: "edit", prompt: request });
  // L'aperçu se calcule sur l'état affiché dans l'atelier (qui peut précéder l'enregistrement automatique).
  const site = baseSite ? validateSite(baseSite) : project.config;
  const charge = !ai.isSimulated;
  if (charge) await spendCredits(project.workspaceId, CREDIT_COSTS.aiEdit, "ai_edit", job.id);
  try {
    const result = await proposeEdit(site, request, currentPageId, ai);
    await repo.recordAICalls([{ ...result.call, jobId: job.id, workspaceId: project.workspaceId }]);
    await repo.finishJob(job.id, "succeeded", { calls: [result.call], simulated: ai.isSimulated, provider: ai.config.provider });
    if (charge && result.proposal.operations.length === 0) await refundCredits(project.workspaceId, CREDIT_COSTS.aiEdit, job.id);
    return { ...result, simulated: ai.isSimulated };
  } catch (error) {
    if (charge) await refundCredits(project.workspaceId, CREDIT_COSTS.aiEdit, job.id);
    await repo.finishJob(job.id, "failed", null, error instanceof Error ? error.message.slice(0, 500) : "Erreur inconnue");
    throw new HttpError(500, "L'assistant n'a pas pu traiter la demande.");
  }
}
