import type { Metadata } from "next";
import { ProductAI } from "@/components/boutique/ProductAI";
import { ProductForm } from "@/components/boutique/ProductForm";
import { boutiqueContext } from "@/server/boutique-context";
import { aiClient } from "@/server/services/generation";

export const metadata: Metadata = { title: "Nouveau produit" };

export default async function NewProductPage({ params, searchParams }: { params: Promise<{ projectId: string }>; searchParams: Promise<{ ia?: string }> }) {
  const { projectId } = await params;
  const { project, settings, siteUrl, readOnly } = await boutiqueContext(projectId);
  const withAI = (await searchParams).ia === "1";
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-2xl font-semibold">Nouveau produit</h2>
      {withAI && !readOnly ? (
        <ProductAI projectId={project.id} currency={settings.currency} siteUrl={siteUrl} simulated={aiClient().isSimulated} />
      ) : (
        <ProductForm projectId={project.id} currency={settings.currency} siteUrl={siteUrl} readOnly={readOnly} />
      )}
    </div>
  );
}
