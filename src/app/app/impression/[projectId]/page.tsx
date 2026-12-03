import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatMoney } from "@/commerce/money";
import { PrintButton } from "@/components/boutique/PrintButton";
import { HttpError } from "@/lib/http";
import { appContext } from "@/server/context";
import { printableOrders } from "@/server/services/delivery";

export const metadata: Metadata = { title: "Impression", robots: { index: false } };

type Search = { type?: string; ids?: string; livreur?: string; statut?: string };

/** Bordereaux à coller sur les colis, ou feuille de route à remettre au livreur. */
export default async function PrintPage({ params, searchParams }: { params: Promise<{ projectId: string }>; searchParams: Promise<Search> }) {
  const { projectId } = await params;
  const q = await searchParams;
  const { user } = await appContext(`/app/impression/${projectId}`);
  const ids = (q.ids ?? "").split(",").filter((id) => /^[0-9a-f-]{36}$/i.test(id)).slice(0, 300);
  const status = q.statut === "shipped" ? "shipped" : q.statut === "confirmed" ? "confirmed" : undefined;
  const courierId = q.livreur && /^[0-9a-f-]{36}$/i.test(q.livreur) ? q.livreur : undefined;
  const data = await printableOrders(user, projectId, { ids: ids.length ? ids : undefined, courierId, status: courierId && !status && !ids.length ? undefined : status }).catch((error) => {
    if (error instanceof HttpError && error.status === 404) notFound();
    throw error;
  });
  const orders = courierId && !ids.length && !status ? data.orders.filter((o) => o.status === "confirmed" || o.status === "shipped") : data.orders;
  const { project, settings } = data;
  const m = (v: number, c: string) => formatMoney(v, c);
  const courier = data.couriers.find((c) => c.id === courierId);
  const sheet = q.type === "feuille";
  const today = new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeZone: settings.timezone }).format(new Date());
  const total = orders.reduce((s, o) => s + o.total, 0);
  const site = project.config.contact;

  return (
    <div className="mx-auto max-w-4xl p-6 text-ink print:max-w-none print:p-0">
      <style>{`@media print { @page { size: A4; margin: 10mm; } .no-print { display: none !important; } .label { break-inside: avoid; } body { background: white; } }`}</style>
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {orders.length} commande{orders.length > 1 ? "s" : ""} · {sheet ? "feuille de route" : "bordereaux"}
        </p>
        <PrintButton />
      </div>
      {orders.length === 0 && <p className="text-muted">Aucune commande à imprimer pour cette sélection.</p>}
      {sheet ? (
        orders.length > 0 && (
          <section>
            <h1 className="text-2xl font-bold">Feuille de route · {project.name}</h1>
            <p className="mb-4 text-sm">
              {today}
              {courier && ` · Livreur : ${courier.name}${courier.phone ? ` (${courier.phone})` : ""}`}
            </p>
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b-2 border-ink">
                  <th className="py-1 pr-2">N°</th>
                  <th className="py-1 pr-2">Client</th>
                  <th className="py-1 pr-2">Téléphone</th>
                  <th className="py-1 pr-2">Adresse</th>
                  <th className="py-1 pr-2">Articles</th>
                  <th className="py-1 pr-2 text-right">À encaisser</th>
                  <th className="py-1 pl-2">Livré / signature</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="border-b border-line align-top">
                    <td className="py-2 pr-2 font-semibold">{o.number}</td>
                    <td className="py-2 pr-2">{o.customer.name}</td>
                    <td className="py-2 pr-2 whitespace-nowrap">{o.customer.phone}</td>
                    <td className="py-2 pr-2">{[o.customer.city, o.customer.address].filter(Boolean).join(", ")}</td>
                    <td className="py-2 pr-2">{o.items.map((i) => `${i.quantity} × ${i.name}`).join(", ")}</td>
                    <td className="py-2 pr-2 text-right font-semibold whitespace-nowrap">{o.paid ? "payée" : m(o.total, o.currency)}</td>
                    <td className="w-28 py-2 pl-2" />
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-ink">
                  <td colSpan={5} className="py-2 font-semibold">
                    Total à encaisser ({orders.filter((o) => !o.paid).length} colis)
                  </td>
                  <td className="py-2 text-right font-bold whitespace-nowrap">{m(orders.filter((o) => !o.paid).reduce((s, o) => s + o.total, 0) || 0, settings.currency)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
            <p className="mt-8 text-sm">Montant remis à la boutique : ______________________ Signature du livreur : ______________________</p>
            <p className="sr-only">Total des commandes : {m(total, settings.currency)}</p>
          </section>
        )
      ) : (
        <div className="grid grid-cols-2 gap-3 print:gap-2">
          {orders.map((o) => (
            <article key={o.id} className="label flex flex-col gap-1.5 rounded-lg border-2 border-dashed border-ink p-3 text-[13px]">
              <div className="flex items-start justify-between gap-2">
                <strong className="text-base">{project.name}</strong>
                <strong className="text-base">n° {o.number}</strong>
              </div>
              {(site.phone || site.whatsapp) && <p className="text-muted">Expéditeur : {site.phone || site.whatsapp}</p>}
              <div className="border-t border-line pt-1.5">
                <p className="text-lg font-bold leading-tight">{o.customer.name}</p>
                <p className="text-base font-semibold">{o.customer.phone}</p>
                <p>{[o.customer.city, o.customer.address].filter(Boolean).join(", ")}</p>
                {o.customer.note && <p className="italic">« {o.customer.note} »</p>}
              </div>
              <p className="border-t border-line pt-1.5">{o.items.map((i) => `${i.quantity} × ${i.name}${Object.keys(i.options).length ? ` (${Object.values(i.options).join(", ")})` : ""}`).join(" ; ")}</p>
              <p className="mt-auto rounded bg-ink px-2 py-1 text-center text-base font-bold text-white print:border print:border-ink print:bg-white print:text-ink">
                {o.paid ? "Déjà payée" : `À encaisser : ${m(o.total, o.currency)}`}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
