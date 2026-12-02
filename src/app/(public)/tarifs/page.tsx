import type { Metadata } from "next";
import { Check, X } from "lucide-react";
import Link from "next/link";
import { CREDIT_COSTS, planPrices, PLANS } from "@/config/plans";

export const metadata: Metadata = { title: "Tarifs" };

export default function PricingPage() {
  const prices = planPrices();
  const plans = Object.values(PLANS);
  const fmt = new Intl.NumberFormat("fr-FR");
  return (
    <div className="mx-auto max-w-6xl px-5 py-16">
      <h1 className="font-display text-5xl font-semibold tracking-tight">Tarifs</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">
        Commencez gratuitement. Une génération de site coûte {CREDIT_COSTS.expressGeneration} crédits, une modification par l&apos;assistant IA{" "}
        {CREDIT_COSTS.aiEdit} crédit.
      </p>
      <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {plans.map((plan) => {
          const price = prices[plan.id];
          const l = plan.limits;
          const rows: [string, boolean][] = [
            [`${l.projects} site${l.projects > 1 ? "s" : ""}`, true],
            [`${l.pagesPerSite} pages par site`, true],
            [`${l.monthlyCredits} crédits par mois`, true],
            [l.customDomains ? `${l.customDomains} domaine${l.customDomains > 1 ? "s" : ""} personnel${l.customDomains > 1 ? "s" : ""}` : "Domaine personnel", l.customDomains > 0],
            ["Sans mention de la plateforme", l.removeBadge],
            [`${l.versionsKept} versions conservées`, true],
            [`${l.storageMb >= 1000 ? `${l.storageMb / 1000} Go` : `${l.storageMb} Mo`} de stockage`, true],
          ];
          return (
            <li key={plan.id} className={`flex flex-col gap-5 rounded-2xl p-6 ${plan.id === "pro" ? "border-2 border-indigo bg-white" : "border border-line bg-white"}`}>
              <div>
                <h2 className="text-lg font-semibold">{plan.name}</h2>
                <p className="text-sm text-muted">{plan.pitch}</p>
              </div>
              <p>
                {plan.id === "free" ? (
                  <span className="font-display text-4xl font-semibold">Gratuit</span>
                ) : price ? (
                  <>
                    <span className="font-display text-4xl font-semibold">{fmt.format(price.amount)}</span> <span className="text-muted">{price.currency} / {price.period}</span>
                  </>
                ) : (
                  <span className="text-lg font-semibold text-muted">Tarif à venir</span>
                )}
              </p>
              <ul className="flex flex-col gap-2.5 text-sm">
                {rows.map(([label, included]) => (
                  <li key={label} className={`flex gap-2 ${included ? "" : "text-muted line-through decoration-ink/30"}`}>
                    {included ? <Check aria-hidden="true" className="size-4 shrink-0 text-success" /> : <X aria-hidden="true" className="size-4 shrink-0" />}
                    <span>
                      {label}
                      {!included && <span className="sr-only"> (non inclus)</span>}
                    </span>
                  </li>
                ))}
              </ul>
              <Link href="/inscription" className={`mt-auto rounded-xl py-3 text-center font-semibold ${plan.id === "pro" ? "bg-indigo text-white" : "border border-line"}`}>
                {plan.id === "free" ? "Commencer" : `Choisir ${plan.name}`}
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="mt-8 text-sm text-muted">
        Paiement par carte bancaire. Le paiement par Mobile Money est prévu ; il sera proposé dès qu&apos;un prestataire sera configuré pour votre pays.
      </p>
    </div>
  );
}
