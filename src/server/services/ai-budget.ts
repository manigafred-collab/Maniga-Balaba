import { HttpError } from "@/lib/http";
import { getRepo } from "@/server/db";

// Plafond de dépense IA de la plateforme, en plus des crédits de chaque client.
// AI_DAILY_BUDGET_USD : dépense maximale par jour (UTC), calculée avec AI_PRICING.
// AI_DAILY_CALL_LIMIT : nombre maximal d'appels réels au modèle par jour.
// Sans ces variables, seuls les crédits et les limites de débit s'appliquent.

export function startOfUtcDay(date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export interface BudgetLimits {
  dailyUsd: number | null;
  dailyCalls: number | null;
}

export function budgetLimits(env: NodeJS.ProcessEnv = process.env): BudgetLimits {
  const usd = Number(env.AI_DAILY_BUDGET_USD);
  const calls = Number(env.AI_DAILY_CALL_LIMIT);
  return { dailyUsd: Number.isFinite(usd) && usd > 0 ? usd : null, dailyCalls: Number.isFinite(calls) && calls > 0 ? Math.floor(calls) : null };
}

export function budgetExceeded(usage: { calls: number; costUsd: number }, limits: BudgetLimits): boolean {
  return (limits.dailyUsd !== null && usage.costUsd >= limits.dailyUsd) || (limits.dailyCalls !== null && usage.calls >= limits.dailyCalls);
}

/** Refuse un nouvel appel IA réel si le plafond du jour est atteint. */
export async function assertAIBudget(simulated: boolean): Promise<void> {
  if (simulated) return;
  const limits = budgetLimits();
  if (limits.dailyUsd === null && limits.dailyCalls === null) return;
  const repo = await getRepo();
  const usage = await repo.aiUsageSince(startOfUtcDay());
  if (budgetExceeded(usage, limits)) {
    console.warn("[ia] plafond journalier atteint", usage, limits);
    throw new HttpError(503, "Le service de rédaction par IA a atteint sa limite journalière. Réessayez demain ou contactez le support.");
  }
}
