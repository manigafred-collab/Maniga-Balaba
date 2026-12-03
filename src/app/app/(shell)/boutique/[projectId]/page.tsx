import type { Metadata } from "next";
import Link from "next/link";
import { formatMoney } from "@/commerce/money";
import { ORDER_STATUS_LABELS } from "@/commerce/status";
import { DayChart } from "@/components/boutique/DayChart";
import { StatusBadge } from "@/components/boutique/common";
import { Card } from "@/components/ui";
import { boutiqueContext } from "@/server/boutique-context";
import { ORDER_STATUSES } from "@/server/db/types";
import { salesDashboard } from "@/server/services/orders";

export const metadata: Metadata = { title: "Tableau de bord" };

const RANGES = [7, 30, 90] as const;

export default async function DashboardPage({ params, searchParams }: { params: Promise<{ projectId: string }>; searchParams: Promise<{ jours?: string }> }) {
  const { projectId } = await params;
  const { user, project } = await boutiqueContext(projectId);
  const requested = Number((await searchParams).jours);
  const days = RANGES.includes(requested as (typeof RANGES)[number]) ? requested : 30;
  const d = await salesDashboard(user, project.id, days);
  const money = (v: number) => formatMoney(v, d.currency);
  const pct = (v: number | null) => (v === null ? "—" : `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(v * 100)} %`);
  const base = `/app/boutique/${project.id}`;
  const tiles = [
    { label: "Visiteurs", value: new Intl.NumberFormat("fr-FR").format(d.visitors), hint: `${new Intl.NumberFormat("fr-FR").format(d.views)} pages vues` },
    { label: "Commandes", value: String(d.orders), hint: `Conversion : ${pct(d.conversionRate)}` },
    { label: "Encaissé (livrées)", value: money(d.revenue), hint: `En cours : ${money(d.pipeline)}` },
    { label: "Panier moyen", value: d.averageOrder ? money(d.averageOrder) : "—", hint: "Hors annulées et retournées" },
    { label: "Taux de confirmation", value: pct(d.confirmationRate), hint: `${d.toConfirm} à confirmer${d.duplicates ? ` · ${d.duplicates} doublon${d.duplicates > 1 ? "s" : ""} signalé${d.duplicates > 1 ? "s" : ""}` : ""}` },
    { label: "Taux de livraison", value: pct(d.deliveryRate), hint: "Livrées / confirmées" },
  ];

  return (
    <div className="flex flex-col gap-5">
      <nav aria-label="Période" className="flex gap-1.5">
        {RANGES.map((r) => (
          <Link key={r} href={`${base}?jours=${r}`} aria-current={r === days ? "page" : undefined} className={`rounded-full border px-3 py-1.5 text-sm ${r === days ? "border-indigo bg-indigo text-white" : "border-line bg-white"}`}>
            {r} jours
          </Link>
        ))}
      </nav>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((t) => (
          <Card key={t.label} className="flex flex-col gap-1 p-4">
            <p className="text-sm text-muted">{t.label}</p>
            <p className="font-display text-3xl font-semibold tracking-tight">{t.value}</p>
            <p className="text-xs text-muted">{t.hint}</p>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <DayChart title="Commandes par jour" points={d.byDay.map((p) => ({ day: p.day, value: p.orders }))} unit={{ one: "commande", many: "commandes" }} />
        </Card>
        <Card className="p-4">
          <DayChart title="Visiteurs par jour" points={d.byDay.map((p) => ({ day: p.day, value: p.visitors }))} unit={{ one: "visiteur", many: "visiteurs" }} />
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-3 p-4">
          <h2 className="font-semibold">Commandes par statut</h2>
          <ul className="flex flex-col divide-y divide-line text-sm">
            {ORDER_STATUSES.map((s) => (
              <li key={s} className="flex items-center justify-between gap-3 py-2">
                <Link href={`${base}/commandes?status=${s}`} className="hover:underline">
                  <StatusBadge status={s} /> <span className="sr-only">{ORDER_STATUS_LABELS[s]}</span>
                </Link>
                <span>
                  <strong>{d.byStatus[s].count}</strong> <span className="text-muted">· {money(d.byStatus[s].amount)}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="flex flex-col gap-3 p-4">
          <h2 className="font-semibold">Produits les plus vendus</h2>
          {d.topProducts.length === 0 ? (
            <p className="text-sm text-muted">Pas encore de vente sur la période.</p>
          ) : (
            <ol className="flex flex-col divide-y divide-line text-sm">
              {d.topProducts.map((p) => (
                <li key={p.name} className="flex justify-between gap-3 py-2">
                  <span>{p.name}</span>
                  <span>
                    {p.quantity} vendu{p.quantity > 1 ? "s" : ""} · <strong>{money(p.amount)}</strong>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
      {d.team.length > 0 && (
        <Card className="flex flex-col gap-3 p-4">
          <h2 className="font-semibold">Confirmation par membre de l&apos;équipe</h2>
          <table className="w-full text-left text-sm">
            <thead className="text-muted">
              <tr className="border-b border-line">
                <th className="py-2 font-semibold">Membre</th>
                <th className="py-2 text-right font-semibold">Appels sans réponse</th>
                <th className="py-2 text-right font-semibold">Confirmées</th>
                <th className="py-2 text-right font-semibold">Annulées</th>
                <th className="py-2 text-right font-semibold">Taux</th>
              </tr>
            </thead>
            <tbody>
              {d.team.map((t) => (
                <tr key={t.userId} className="border-b border-line">
                  <td className="py-2">{t.name}</td>
                  <td className="py-2 text-right">{t.calls}</td>
                  <td className="py-2 text-right">{t.confirmed}</td>
                  <td className="py-2 text-right">{t.cancelled}</td>
                  <td className="py-2 text-right">{pct(t.confirmed + t.cancelled ? t.confirmed / (t.confirmed + t.cancelled) : null)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      <p className="text-xs text-muted">
        Visiteurs : comptés une fois par jour et par appareil, sans cookie ni adresse IP conservée ; les robots sont exclus. Montants en {d.currency}.
      </p>
    </div>
  );
}
