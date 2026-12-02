import { createHmac, timingSafeEqual } from "node:crypto";
import { PLATFORM } from "@/config/platform";
import { isPlanId, PLANS, type PlanId } from "@/config/plans";
import { HttpError } from "@/lib/http";
import { requireMembership } from "@/server/auth/guard";
import { getRepo } from "@/server/db";
import type { User } from "@/server/db/types";
import { audit } from "./audit";

// Paiements. Un abonnement ou un achat de crédits n'est activé QUE sur réception
// d'une notification signée et vérifiée du prestataire, jamais sur simple retour
// du navigateur. Carte : Stripe. Mobile Money : contrat prêt, prestataire à brancher.

// ------------------------------------------------------------------ Stripe

/** Vérifie l'en-tête Stripe-Signature (t=…, v1=…) avec une tolérance de 5 minutes. */
export function verifyStripeSignature(payload: string, header: string | null, secret: string, now = Date.now()): boolean {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=", 2) as [string, string]));
  const timestamp = Number(parts.t);
  if (!timestamp || Math.abs(now / 1000 - timestamp) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${payload}`, "utf8").digest();
  const signatures = header
    .split(",")
    .filter((p) => p.startsWith("v1="))
    .map((p) => Buffer.from(p.slice(3), "hex"));
  return signatures.some((sig) => sig.length === expected.length && timingSafeEqual(sig, expected));
}

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET);
}

function stripePriceFor(planId: PlanId): string | undefined {
  return process.env[`STRIPE_PRICE_${planId.toUpperCase()}`];
}

export async function createCheckout(user: User, workspaceId: string, planIdInput: string): Promise<{ url: string }> {
  await requireMembership(workspaceId, user.id, "owner");
  if (!isPlanId(planIdInput) || planIdInput === "free") throw new HttpError(400, "Offre inconnue.");
  const price = stripePriceFor(planIdInput);
  if (!stripeConfigured() || !price) {
    throw new HttpError(503, "Le paiement en ligne n'est pas encore configuré sur cette plateforme. Contactez le support pour changer d'offre.");
  }
  const form = new URLSearchParams({
    mode: "subscription",
    "line_items[0][price]": price,
    "line_items[0][quantity]": "1",
    success_url: `${PLATFORM.url}/app/abonnement?paiement=ok`,
    cancel_url: `${PLATFORM.url}/app/abonnement?paiement=annule`,
    client_reference_id: workspaceId,
    customer_email: user.email,
    "metadata[workspaceId]": workspaceId,
    "metadata[planId]": planIdInput,
    "subscription_data[metadata][workspaceId]": workspaceId,
    "subscription_data[metadata][planId]": planIdInput,
  });
  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, "content-type": "application/x-www-form-urlencoded" },
    body: form,
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new HttpError(502, "Le prestataire de paiement n'a pas répondu. Réessayez.");
  const session = (await response.json()) as { url?: string };
  if (!session.url) throw new HttpError(502, "Réponse inattendue du prestataire de paiement.");
  await audit({ action: "billing.checkout_started", targetType: "workspace", targetId: workspaceId, workspaceId, userId: user.id, meta: { planId: planIdInput } });
  return { url: session.url };
}

interface StripeEvent {
  id: string;
  type: string;
  data: { object: Record<string, unknown> & { metadata?: Record<string, string> } };
}

/** Traite un évènement Stripe déjà vérifié. Idempotent : rejouer un évènement ne change rien. */
export async function handleStripeEvent(event: StripeEvent): Promise<{ handled: boolean }> {
  const repo = await getRepo();
  const object = event.data.object;
  const meta = object.metadata ?? {};
  const workspaceId = meta.workspaceId || (object.client_reference_id as string | undefined);

  switch (event.type) {
    case "checkout.session.completed": {
      if (!workspaceId || !meta.planId || !isPlanId(meta.planId)) return { handled: false };
      if (object.payment_status !== "paid" && object.status !== "complete") return { handled: false };
      const { created } = await repo.recordPayment({
        workspaceId,
        provider: "stripe",
        providerRef: String(object.id),
        kind: "subscription",
        amountMinor: Number(object.amount_total ?? 0),
        currency: String(object.currency ?? "").toUpperCase(),
        status: "paid",
      });
      if (created) {
        await repo.upsertSubscription({ workspaceId, planId: meta.planId, status: "active", provider: "stripe", providerRef: (object.subscription as string) ?? null, currentPeriodEnd: null });
        await audit({ action: "billing.subscription_activated", targetType: "workspace", targetId: workspaceId, workspaceId, meta: { planId: meta.planId, event: event.id } });
      }
      return { handled: true };
    }
    case "invoice.payment_failed": {
      if (!workspaceId) return { handled: false };
      const sub = await repo.getSubscription(workspaceId);
      if (sub) await repo.upsertSubscription({ ...sub, status: "past_due" });
      return { handled: true };
    }
    case "customer.subscription.deleted": {
      if (!workspaceId) return { handled: false };
      const sub = await repo.getSubscription(workspaceId);
      if (sub) {
        await repo.upsertSubscription({ ...sub, status: "canceled" });
        await audit({ action: "billing.subscription_canceled", targetType: "workspace", targetId: workspaceId, workspaceId, meta: { event: event.id } });
      }
      return { handled: true };
    }
    default:
      return { handled: false };
  }
}

// ------------------------------------------------------------------ Mobile Money

/**
 * Contrat d'un prestataire Mobile Money (CinetPay, Paystack, PawaPay, FedaPay…).
 * NON IMPLÉMENTÉ : le choix dépend des pays servis et d'un compte marchand.
 * Règle à respecter : activer l'offre uniquement depuis `verifyNotification`.
 */
export interface MobileMoneyProvider {
  id: string;
  initiate(input: { workspaceId: string; planId: PlanId; amount: number; currency: string; phone: string }): Promise<{ redirectUrl: string; reference: string }>;
  verifyNotification(rawBody: string, headers: Headers): Promise<{ reference: string; status: "paid" | "failed"; amount: number; workspaceId: string; planId: PlanId } | null>;
}

export const PLAN_NAMES = Object.fromEntries(Object.values(PLANS).map((p) => [p.id, p.name]));
