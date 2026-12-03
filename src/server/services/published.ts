import { cache } from "react";
import { shopConfig, type Catalog, type PublicProduct } from "@/commerce/catalog";
import { getRepo } from "@/server/db";
import type { Page } from "@/site/schema";
import { pageFor, resolvePublishedSite } from "./publishing";
import { storeSettings, toPublicProduct } from "./store";

// Chargement d'une page de site publié : page du site ou page produit
// (/produit/<adresse>), avec la boutique quand la page en a besoin.

export interface PublishedView {
  projectId: string;
  site: Awaited<ReturnType<typeof resolvePublishedSite>> extends infer R ? (R extends { site: infer S } ? S : never) : never;
  page: Page;
  catalog: Catalog;
  product: PublicProduct | null;
  related: PublicProduct[];
}

/** Arguments simples (pas d'objet) : le cache de requête de React compare par identité. */
export const loadPublished = cache(async (kind: "subdomain" | "hostname", value: string, pathKey: string): Promise<PublishedView | null> => {
  const published = await resolvePublishedSite(kind === "subdomain" ? { subdomain: value } : { hostname: value });
  if (!published) return null;
  const path = pathKey ? pathKey.split("/") : [];
  const repo = await getRepo();
  const settings = await storeSettings(published.projectId);
  const shop = shopConfig(published.projectId, settings);

  if (path[0] === "produit" && path.length === 2) {
    const products = (await repo.listProducts(published.projectId, { activeOnly: true })).map(toPublicProduct);
    const product = products.find((p) => p.slug === path[1]);
    const home = pageFor(published.site, []);
    if (!product || !home) return null;
    const page: Page = {
      ...home,
      id: "__produit",
      slug: `produit/${product.slug}`,
      title: product.name,
      showInNav: false,
      seo: { title: `${product.name} · ${published.site.identity.name}`.slice(0, 70), description: product.description.replace(/\s+/g, " ").trim().slice(0, 170) },
      sections: [],
    };
    const related = products.filter((p) => p.id !== product.id && p.available && (!product.category || p.category === product.category)).slice(0, 4);
    return { projectId: published.projectId, site: published.site, page, catalog: { products, shop }, product, related };
  }

  const page = pageFor(published.site, path);
  if (!page) return null;
  const needsProducts = page.sections.some((s) => s.type === "products" && !s.hidden);
  const products = needsProducts ? (await repo.listProducts(published.projectId, { activeOnly: true })).map(toPublicProduct) : [];
  return { projectId: published.projectId, site: published.site, page, catalog: { products, shop }, product: null, related: [] };
});
