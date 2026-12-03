import type { Catalog, PublicProduct } from "@/commerce/catalog";
import { SiteRenderer } from "@/renderer/SiteRenderer";
import { ProductView } from "@/renderer/product";
import type { Page, SiteConfig } from "@/site/schema";
import { productStructuredData, structuredData, type SiteKey } from "@/server/services/seo";
import { SiteRuntime } from "./SiteRuntime";

/** Page d'un site publié : rendu des composants autorisés + données structurées + pixels et visites. */
export function PublishedPage({
  site,
  page,
  projectId,
  siteKey,
  basePath,
  formStatus,
  catalog,
  product,
  related = [],
}: {
  site: SiteConfig;
  page: Page;
  projectId: string;
  siteKey: SiteKey;
  basePath: string;
  formStatus: "sent" | "error" | null;
  catalog?: Catalog;
  product?: PublicProduct | null;
  related?: PublicProduct[];
}) {
  // JSON échappé : aucun « < » ne peut refermer la balise script.
  const ld = product && catalog ? productStructuredData(site, siteKey, product, catalog.shop.currency) : page.slug === "" ? structuredData(site, siteKey) : null;
  const json = ld ? JSON.stringify(ld).replace(/</g, "\\u003c") : null;
  return (
    <>
      {json && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />}
      <SiteRenderer
        site={site}
        page={page}
        basePath={basePath}
        formAction={`/api/sites/${projectId}/contact`}
        formStatus={formStatus}
        catalog={catalog}
        main={product ? (ctx) => <ProductView ctx={ctx} product={product} related={related} /> : undefined}
      />
      <SiteRuntime projectId={projectId} metaPixelId={catalog?.shop.pixels.metaPixelId ?? ""} tiktokPixelId={catalog?.shop.pixels.tiktokPixelId ?? ""} />
    </>
  );
}

export function formStatusFrom(value: string | string[] | undefined): "sent" | "error" | null {
  return value === "envoye" ? "sent" : value === "erreur" ? "error" : null;
}
