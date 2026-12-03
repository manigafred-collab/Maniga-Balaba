import type { Page, SiteConfig } from "@/site/schema";

// Typographie française à l'affichage : espace insécable avant « ? ! : ; » et
// à l'intérieur des guillemets, pour qu'un signe ne se retrouve jamais seul en
// début de ligne. Les données enregistrées ne sont pas modifiées.

const NBSP = "\u00A0";
const SKIP = new Set(["href", "src", "id", "type", "icon", "variant", "tone"]);

export function frenchSpacing(text: string): string {
  return text
    .replace(/[ \u202F](?=[?!:;»])/g, NBSP)
    .replace(/«[ \u202F]/g, `«${NBSP}`);
}

function deep<T>(value: T, key = ""): T {
  if (typeof value === "string") return (SKIP.has(key) ? value : frenchSpacing(value)) as T;
  if (Array.isArray(value)) return value.map((v) => deep(v, key)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, deep(v, k)])) as T;
  }
  return value;
}

/** Version d'affichage du site et de la page (uniquement pour les sites en français). */
export function displayVersion(site: SiteConfig, page: Page): { site: SiteConfig; page: Page } {
  if (site.identity.language !== "fr") return { site, page };
  const shownSite = { ...site, identity: deep(site.identity), pages: site.pages.map((p) => ({ ...p, title: frenchSpacing(p.title) })) };
  return { site: shownSite, page: deep(page) };
}
