import type { Metadata } from "next";
import Link from "next/link";
import { ProductList } from "@/components/boutique/ProductList";
import { Card } from "@/components/ui";
import { boutiqueContext } from "@/server/boutique-context";
import { listProductsForUser } from "@/server/services/store";
import { workspacePlan } from "@/server/services/billing";

export const metadata: Metadata = { title: "Produits" };

export default async function ProductsPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const { user, project, settings, readOnly } = await boutiqueContext(projectId);
  const [products, plan] = await Promise.all([listProductsForUser(user, project.id), workspacePlan(project.workspaceId)]);
  const base = `/app/boutique/${project.id}/produits`;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {products.length} / {plan.limits.products} produits avec l&apos;offre {plan.name}. Pour les afficher sur le site, ajoutez une section « Produits » dans l&apos;atelier.
        </p>
        {!readOnly && products.length < plan.limits.products && (
          <div className="flex gap-2">
            <Link href={`${base}/nouveau?ia=1`} className="rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-semibold">
              Créer avec l&apos;IA
            </Link>
            <Link href={`${base}/nouveau`} className="rounded-xl bg-indigo px-4 py-2.5 text-sm font-semibold text-white">
              Ajouter un produit
            </Link>
          </div>
        )}
      </div>
      {products.length === 0 ? (
        <Card className="flex flex-col gap-2 p-6">
          <p className="font-semibold">Aucun produit pour l&apos;instant.</p>
          <p className="text-sm text-muted">Ajoutez votre premier produit : nom, photos, prix. Chaque produit a sa propre page avec un formulaire de commande.</p>
        </Card>
      ) : (
        <ProductList projectId={project.id} currency={settings.currency} products={products} readOnly={readOnly} />
      )}
    </div>
  );
}
