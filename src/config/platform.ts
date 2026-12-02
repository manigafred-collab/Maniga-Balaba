/**
 * Identité de la plateforme. « Batik » est un nom de travail : il se change ici,
 * et partout ailleurs le code lit ces valeurs.
 */
export const PLATFORM = {
  name: process.env.NEXT_PUBLIC_PLATFORM_NAME || "Batik",
  // Sur Vercel sans domaine personnel, l'adresse de production fournie par Vercel est utilisée.
  url:
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
  /** Domaine des sites publiés : <sous-domaine>.<rootDomain>. */
  rootDomain: process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000",
  supportEmail: process.env.SUPPORT_EMAIL || "support@example.com",
} as const;

/** Sous-domaines que les clients ne peuvent pas réserver. */
export const RESERVED_SUBDOMAINS = new Set([
  "www", "app", "api", "admin", "studio", "static", "assets", "cdn", "mail", "smtp", "status", "docs", "help", "support", "blog", "dashboard", "billing", "auth", "login",
]);

/** Adresse publique d'un site publié sur un sous-domaine de la plateforme. */
export function publicSiteUrl(subdomain: string): string {
  const root = PLATFORM.rootDomain;
  const local = root.startsWith("localhost") || root.startsWith("127.");
  return `${local ? "http" : "https"}://${subdomain}.${root}`;
}
