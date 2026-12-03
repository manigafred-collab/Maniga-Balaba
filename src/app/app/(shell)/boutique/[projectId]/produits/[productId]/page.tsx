import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/boutique/ProductForm";
import { Alert } from "@/components/ui";
import { HttpError } from "@/lib/http";
import { boutiqueContext } from "@/server/boutique-context";
import { getProductForUser } from "@/server/services/store";

export const metadata: Metadata = { title: "Produit" };

export default async function ProductPage({ params, searchParams }: { params: Promise<{ projectId: string; productId: string }>; searchParams: Promise<{ cree?: string }> }) {
  const { projectId, productId } = await params;
  const { user, project, settings, siteUrl, readOnly } = await boutiqueContext(projectId);
  const product = await getProductForUser(user, project.id, productId).catch((error) => {
    if (error instanceof HttpError && error.status === 404) notFound();
    throw error;
  });
  const created = (await searchParams).cree === "1";
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold">{product.name}</h2>
        {siteUrl && product.status === "active" && (
          <a href={`${siteUrl}/produit/${product.slug}`} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-indigo underline">
            Voir la page du produit
          </a>
        )}
      </div>
      {created && <Alert tone="success">Produit créé. Sa page est en ligne dès que le site est publié.</Alert>}
      <ProductForm key={product.updatedAt.toString()} projectId={project.id} currency={settings.currency} product={product} siteUrl={siteUrl} readOnly={readOnly} />
    </div>
  );
}
