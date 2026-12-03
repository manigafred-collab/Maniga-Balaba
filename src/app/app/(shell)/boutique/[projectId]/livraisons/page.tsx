import type { Metadata } from "next";
import { Couriers } from "@/components/boutique/Couriers";
import { boutiqueContext } from "@/server/boutique-context";
import { courierBalances } from "@/server/services/delivery";

export const metadata: Metadata = { title: "Livraisons" };

export default async function DeliveriesPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const { user, project, readOnly } = await boutiqueContext(projectId);
  const { currency, rows, remittances } = await courierBalances(user, project.id);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2 text-sm">
        <a href={`/app/impression/${project.id}?type=bordereaux&statut=confirmed`} target="_blank" rel="noopener" className="rounded-xl border border-line bg-white px-3 py-2 font-semibold">
          Bordereaux des commandes confirmées
        </a>
        <a href={`/app/impression/${project.id}?type=feuille&statut=confirmed`} target="_blank" rel="noopener" className="rounded-xl border border-line bg-white px-3 py-2 font-semibold">
          Feuille de route des commandes confirmées
        </a>
      </div>
      <Couriers projectId={project.id} currency={currency} rows={rows} remittances={remittances} readOnly={readOnly} />
    </div>
  );
}
