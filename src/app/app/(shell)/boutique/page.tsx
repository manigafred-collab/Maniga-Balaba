import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card } from "@/components/ui";
import { appContext } from "@/server/context";
import { getRepo } from "@/server/db";

export const metadata: Metadata = { title: "Boutiques" };

/** Chaque site peut vendre : produits, commandes et réglages se gèrent par site. */
export default async function BoutiquesPage() {
  const { workspace } = await appContext("/app/boutique");
  const repo = await getRepo();
  const projects = await repo.listProjects(workspace.id);
  const rows = await Promise.all(
    projects.map(async (p) => ({
      project: p,
      live: (await repo.getPublication(p.id))?.status === "live",
      products: (await repo.listProducts(p.id)).length,
      pending: (await repo.listOrders(p.id, { status: "pending", limit: 1, offset: 0 })).total,
    })),
  );
  return (
    <>
      <div>
        <h1 className="font-display text-4xl font-semibold tracking-tight">Boutiques</h1>
        <p className="text-muted">Produits, commandes, livraison et marketing de chacun de vos sites.</p>
      </div>
      {rows.length === 0 ? (
        <Card className="p-6 text-muted">
          Aucun site pour l&apos;instant. <Link href="/app/nouveau" className="font-semibold text-indigo underline">Créez un site</Link> puis ajoutez vos produits.
        </Card>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {rows.map(({ project, live, products, pending }) => (
            <li key={project.id}>
              <Link href={`/app/boutique/${project.id}`} className="block rounded-2xl border border-line bg-white p-5 transition-colors hover:border-indigo">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-lg font-semibold">{project.name}</h2>
                  {live ? <Badge tone="success">En ligne</Badge> : <Badge>Non publiée</Badge>}
                </div>
                <p className="mt-2 text-sm text-muted">
                  {products} produit{products > 1 ? "s" : ""}
                  {pending > 0 && (
                    <>
                      {" "}
                      · <strong className="text-ink">{pending} commande{pending > 1 ? "s" : ""} à traiter</strong>
                    </>
                  )}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
