import type { Metadata } from "next";
import Link from "next/link";
import { COUNTRIES, type CountryCode } from "@/commerce/money";
import { ManualOrder, OrderList, OrdersFilters } from "@/components/boutique/Orders";
import { boutiqueContext } from "@/server/boutique-context";
import { getRepo } from "@/server/db";
import { ORDER_STATUSES } from "@/server/db/types";
import { listOrdersForUser, orderFilterSchema } from "@/server/services/orders";
import { listProductsForUser } from "@/server/services/store";

export const metadata: Metadata = { title: "Commandes" };

export default async function OrdersPage({ params, searchParams }: { params: Promise<{ projectId: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { projectId } = await params;
  const raw = await searchParams;
  const { user, project, settings, readOnly } = await boutiqueContext(projectId);
  // Lien de l'e-mail de commande (?n=12) : recherche directe de ce numéro.
  const filter = orderFilterSchema.safeParse(raw.n && /^\d{1,9}$/.test(raw.n) && !raw.query ? { ...raw, query: raw.n } : raw);
  const f = filter.success ? filter.data : { page: 1 };
  const repo = await getRepo();
  const [result, products, counts, members, couriers] = await Promise.all([
    listOrdersForUser(user, project.id, f),
    listProductsForUser(user, project.id),
    Promise.all([undefined, ...ORDER_STATUSES].map(async (s) => [s ?? "all", (await repo.listOrders(project.id, { status: s, limit: 1, offset: 0 })).total] as const)),
    repo.listMembers(project.workspaceId),
    repo.listCouriers(project.id),
  ]);
  const base = `/app/boutique/${project.id}/commandes`;
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const link = (page: number) => `${base}?${new URLSearchParams({ ...(f.status ? { status: f.status } : {}), ...(f.query ? { query: f.query } : {}), page: String(page) })}`;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-xl text-sm text-muted">
          Appelez ou écrivez au client pour confirmer, puis faites avancer la commande. L&apos;onglet « Nouvelle » est votre file d&apos;appels : rappels prévus d&apos;abord, puis commandes jamais appelées, puis injoignables. Cochez des commandes pour les confirmer, les confier à un livreur ou imprimer leurs bordereaux.
        </p>
        {!readOnly && <ManualOrder projectId={project.id} currency={settings.currency} products={products.filter((p) => p.status === "active")} />}
      </div>
      <OrdersFilters base={base} status={f.status} query={f.query ?? ""} counts={Object.fromEntries(counts)} />
      <OrderList
        projectId={project.id}
        orders={result.orders}
        currency={settings.currency}
        dial={COUNTRIES[settings.country as CountryCode].dial}
        siteName={project.name}
        readOnly={readOnly}
        openNumber={raw.n ? Number(raw.n) : undefined}
        timeZone={settings.timezone}
        members={members.filter((m) => m.role !== "viewer").map((m) => ({ userId: m.userId, name: m.name }))}
        couriers={couriers.map((c) => ({ id: c.id, name: c.name, active: c.active }))}
      />
      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-center gap-3 text-sm">
          {result.page > 1 && <Link href={link(result.page - 1)} className="font-semibold text-indigo">← Précédentes</Link>}
          <span className="text-muted">
            Page {result.page} / {pages}
          </span>
          {result.page < pages && <Link href={link(result.page + 1)} className="font-semibold text-indigo">Suivantes →</Link>}
        </nav>
      )}
    </div>
  );
}
