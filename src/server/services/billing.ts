import { CREDIT_COSTS, isPlanId, PLANS, type Plan } from "@/config/plans";
import { HttpError } from "@/lib/http";
import type { SiteConfig } from "@/site/schema";
import { getRepo } from "@/server/db";
import type { CreditEntry } from "@/server/db/types";

// Offre en cours, crédits et quotas. Toute action coûteuse vérifie ici, côté
// serveur, que l'espace de travail en a le droit avant de s'exécuter.

export function monthKey(date = new Date()): string {
  return date.toISOString().slice(0, 7);
}

export async function workspacePlan(workspaceId: string): Promise<Plan> {
  const repo = await getRepo();
  const sub = await repo.getSubscription(workspaceId);
  if (!sub || sub.status === "canceled" || !isPlanId(sub.planId)) return PLANS.free;
  if (sub.currentPeriodEnd && sub.currentPeriodEnd < new Date()) return PLANS.free;
  return PLANS[sub.planId];
}

/** Recharge mensuelle : complète le solde jusqu'au niveau de l'offre, une fois par mois. */
export async function ensureMonthlyGrant(workspaceId: string): Promise<void> {
  const repo = await getRepo();
  const plan = await workspacePlan(workspaceId);
  const balance = await repo.creditBalance(workspaceId);
  const delta = Math.max(0, plan.limits.monthlyCredits - balance);
  await repo.addCreditEntry({ workspaceId, delta, reason: "monthly_grant", ref: `${monthKey()}:${plan.id}` });
}

export async function spendCredits(workspaceId: string, amount: number, reason: CreditEntry["reason"], ref: string): Promise<void> {
  const repo = await getRepo();
  await ensureMonthlyGrant(workspaceId);
  const balance = await repo.creditBalance(workspaceId);
  if (balance < amount) {
    throw new HttpError(402, `Crédits insuffisants : cette action coûte ${amount} crédit${amount > 1 ? "s" : ""}, il vous en reste ${balance}.`);
  }
  await repo.addCreditEntry({ workspaceId, delta: -amount, reason, ref });
}

export async function refundCredits(workspaceId: string, amount: number, ref: string): Promise<void> {
  const repo = await getRepo();
  await repo.addCreditEntry({ workspaceId, delta: amount, reason: "refund", ref });
}

export async function assertCanCreateProject(workspaceId: string): Promise<void> {
  const repo = await getRepo();
  const plan = await workspacePlan(workspaceId);
  const count = (await repo.listProjects(workspaceId)).length;
  if (count >= plan.limits.projects) {
    throw new HttpError(402, `Votre offre ${plan.name} permet ${plan.limits.projects} site${plan.limits.projects > 1 ? "s" : ""}. Supprimez un site ou changez d'offre.`);
  }
}

export async function assertSiteWithinPlan(workspaceId: string, site: SiteConfig): Promise<void> {
  const plan = await workspacePlan(workspaceId);
  if (site.pages.length > plan.limits.pagesPerSite) {
    throw new HttpError(402, `Votre offre ${plan.name} permet ${plan.limits.pagesPerSite} pages par site.`);
  }
  if (!site.branding.showBadge && !plan.limits.removeBadge) {
    throw new HttpError(402, `Le retrait de la mention ${"« Site créé avec »"} est inclus à partir de l'offre Starter.`);
  }
}

export async function assertDomainQuota(workspaceId: string, current: number): Promise<void> {
  const plan = await workspacePlan(workspaceId);
  if (current >= plan.limits.customDomains) {
    throw new HttpError(402, plan.limits.customDomains === 0 ? "Les domaines personnels sont inclus à partir de l'offre Starter." : `Votre offre permet ${plan.limits.customDomains} domaine(s) personnel(s).`);
  }
}

export async function assertStorage(workspaceId: string, addBytes: number): Promise<void> {
  const repo = await getRepo();
  const plan = await workspacePlan(workspaceId);
  const used = await repo.workspaceStorageBytes(workspaceId);
  if (used + addBytes > plan.limits.storageMb * 1024 * 1024) {
    throw new HttpError(402, `Espace de stockage plein (${plan.limits.storageMb} Mo inclus dans l'offre ${plan.name}).`);
  }
}

export async function usageSummary(workspaceId: string) {
  const repo = await getRepo();
  await ensureMonthlyGrant(workspaceId);
  const [plan, balance, entries, projects, storage, subscription, payments] = await Promise.all([
    workspacePlan(workspaceId),
    repo.creditBalance(workspaceId),
    repo.listCreditEntries(workspaceId, 50),
    repo.listProjects(workspaceId),
    repo.workspaceStorageBytes(workspaceId),
    repo.getSubscription(workspaceId),
    repo.listPayments(workspaceId),
  ]);
  const thisMonth = monthKey();
  const spentThisMonth = entries
    .filter((e) => e.delta < 0 && monthKey(e.createdAt) === thisMonth)
    .reduce((s, e) => s - e.delta, 0);
  return { plan, balance, entries, projects: projects.length, storageBytes: storage, subscription, payments, spentThisMonth, costs: CREDIT_COSTS };
}
