import { SiteRenderer } from "@/renderer/SiteRenderer";
import type { Page, SiteConfig } from "@/site/schema";
import { structuredData, type SiteKey } from "@/server/services/seo";

/** Page d'un site publié : rendu des composants autorisés + données structurées. */
export function PublishedPage({ site, page, projectId, siteKey, basePath, formStatus }: { site: SiteConfig; page: Page; projectId: string; siteKey: SiteKey; basePath: string; formStatus: "sent" | "error" | null }) {
  // JSON échappé : aucun « < » ne peut refermer la balise script.
  const json = JSON.stringify(structuredData(site, siteKey)).replace(/</g, "\\u003c");
  return (
    <>
      {page.slug === "" && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />}
      <SiteRenderer site={site} page={page} basePath={basePath} formAction={`/api/sites/${projectId}/contact`} formStatus={formStatus} />
    </>
  );
}

export function formStatusFrom(value: string | string[] | undefined): "sent" | "error" | null {
  return value === "envoye" ? "sent" : value === "erreur" ? "error" : null;
}
