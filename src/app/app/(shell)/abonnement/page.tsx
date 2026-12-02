import type { Metadata } from "next";
import { CheckoutButton } from "@/components/dashboard/actions";
import { Alert, Badge, Card } from "@/components/ui";
import { planPrices, PLANS } from "@/config/plans";
import { appContext } from "@/server/context";
import { usageSummary } from "@/server/services/billing";
import { stripeConfigured } from "@/server/services/payments";

export const metadata: Metadata = { title: "Abonnement et factures" };

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ paiement?: string }> }) {
  const { workspace } = await appContext("/app/abonnement");
  const { paiement } = await searchParams;
  const usage = await usageSummary(workspace.id);
  const prices = planPrices();
  const online = stripeConfigured();
  const nf = new Intl.NumberFormat("fr-FR");
  const fmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" });

  return (
    <>
      <h1 className="font-display text-4xl font-semibold tracking-tight">Abonnement et factures</h1>
      {paiement === "ok" && (
        <Alert tone="success">
          Paiement transmis. Votre offre est activée dès que le prestataire de paiement confirme l&apos;opération au serveur (notification signée) ; actualisez la page dans un instant.
        </Alert>
      )}
      {paiement === "annule" && <Alert tone="info">Paiement annulé : aucune somme n&apos;a été prélevée.</Alert>}
      {!online && (
        <Alert tone="warning">
          Le paiement en ligne n&apos;est pas encore configuré sur cette installation (clés du prestataire absentes). Les changements d&apos;offre se font pour l&apos;instant par l&apos;administrateur.
        </Alert>
      )}
      <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <p className="text-sm text-muted">Offre actuelle</p>
          <p className="font-display text-3xl font-semibold">{usage.plan.name}</p>
        </div>
        {usage.subscription && (
          <p className="text-sm text-muted">
            {usage.subscription.status === "active" ? "Active" : usage.subscription.status === "past_due" ? "Paiement en retard" : "Résiliée"}
            {usage.subscription.currentPeriodEnd ? ` · jusqu'au ${fmt.format(usage.subscription.currentPeriodEnd)}` : ""}
          </p>
        )}
      </Card>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Object.values(PLANS).map((plan) => {
          const price = prices[plan.id];
          const current = plan.id === usage.plan.id;
          return (
            <Card key={plan.id} className={`flex flex-col gap-3 p-5 ${current ? "border-2 border-indigo" : ""}`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold">{plan.name}</h2>
                {current && <Badge tone="indigo">Actuelle</Badge>}
              </div>
              <p className="text-sm text-muted">{plan.pitch}</p>
              <p className="font-semibold">{plan.id === "free" ? "Gratuit" : price ? `${nf.format(price.amount)} ${price.currency} / ${price.period}` : "Tarif à venir"}</p>
              <ul className="flex flex-col gap-1 text-sm text-muted">
                <li>{plan.limits.projects} site(s), {plan.limits.pagesPerSite} pages par site</li>
                <li>{plan.limits.monthlyCredits} crédits par mois</li>
                <li>{plan.limits.customDomains ? `${plan.limits.customDomains} domaine(s) personnel(s)` : "Sans domaine personnel"}</li>
              </ul>
              {plan.id !== "free" && !current && (
                <div className="mt-auto">
                  <CheckoutButton planId={plan.id} label="Payer par carte" disabled={!online || !price} />
                </div>
              )}
            </Card>
          );
        })}
      </section>

      <Card className="flex flex-col gap-1 p-5 text-sm">
        <h2 className="font-semibold">Mobile Money</h2>
        <p className="text-muted">
          Le paiement par Mobile Money (Orange Money, MTN MoMo, Wave…) est prévu dans l&apos;architecture mais n&apos;est pas encore branché : il faut choisir un agrégateur et
          disposer d&apos;un compte marchand. Il n&apos;est donc pas proposé ici.
        </p>
      </Card>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Historique des paiements</h2>
        {usage.payments.length === 0 ? (
          <Card className="p-6 text-muted">Aucun paiement.</Card>
        ) : (
          <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
            {usage.payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                <span>
                  {fmt.format(p.createdAt)} · {p.kind === "subscription" ? "Abonnement" : "Crédits"} · {p.provider}
                </span>
                <span className="font-semibold tabular-nums">
                  {nf.format(p.amountMinor / 100)} {p.currency.toUpperCase()} · {p.status === "paid" ? "payé" : p.status === "refunded" ? "remboursé" : "échec"}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-muted">Les factures détaillées sont émises par le prestataire de paiement et envoyées par e-mail.</p>
      </section>
    </>
  );
}
