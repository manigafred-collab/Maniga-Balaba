import type { Metadata } from "next";
import type { PublicProduct } from "@/commerce/catalog";
import { toDecimal } from "@/commerce/money";
import { PLATFORM, publicSiteUrl } from "@/config/platform";
import type { Page, SiteConfig } from "@/site/schema";

// Référencement des sites publiés. Tout vient de la configuration du client :
// aucune note, aucun avis ni aucune donnée n'est ajouté dans les données structurées.

export type SiteKey = { subdomain: string } | { hostname: string };

/** Adresse de base d'un site publié (sans barre finale). */
export function siteBaseUrl(key: SiteKey): string {
  if ("hostname" in key) return `https://${key.hostname}`;
  const root = PLATFORM.rootDomain;
  if (!process.env.NEXT_PUBLIC_ROOT_DOMAIN || root.startsWith("localhost")) return `${PLATFORM.url.replace(/\/$/, "")}/s/${key.subdomain}`;
  return publicSiteUrl(key.subdomain);
}

export function pageTitle(site: SiteConfig, page: Page): string {
  if (page.seo.title) return page.seo.title;
  return page.slug === "" ? site.seo.siteTitle || site.identity.name : `${page.title} · ${site.identity.name}`;
}

export function pageDescription(site: SiteConfig, page: Page): string {
  return page.seo.description || site.seo.description || site.identity.tagline;
}

function absolute(base: string, src: string | undefined): string | undefined {
  if (!src) return undefined;
  if (/^https:\/\//.test(src)) return src;
  return `${PLATFORM.url.replace(/\/$/, "")}${src}`;
}

function firstImage(page: Page): string | undefined {
  for (const section of page.sections) {
    if (section.hidden) continue;
    if ((section.type === "hero" || section.type === "about") && section.image?.src) return section.image.src;
  }
  return undefined;
}

export function publishedMetadata(site: SiteConfig, page: Page, key: SiteKey, productImage?: string): Metadata {
  const base = siteBaseUrl(key);
  const url = page.slug ? `${base}/${page.slug}` : base;
  const title = pageTitle(site, page);
  const description = pageDescription(site, page);
  const image = absolute(base, productImage ?? firstImage(page) ?? site.identity.logo?.src);
  return {
    title: { absolute: title },
    description,
    keywords: site.seo.keywords.length ? site.seo.keywords : undefined,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      title,
      description,
      siteName: site.identity.name,
      locale: site.identity.language === "en" ? "en_US" : "fr_FR",
      images: image ? [{ url: image }] : undefined,
    },
    twitter: { card: image ? "summary_large_image" : "summary", title, description },
    robots: { index: true, follow: true },
    icons: site.identity.logo?.src ? { icon: absolute(base, site.identity.logo.src) } : undefined,
  };
}

const SCHEMA_TYPES: Partial<Record<SiteConfig["identity"]["sector"], string>> = {
  restaurant: "Restaurant",
  hotel: "Hotel",
  medical: "MedicalBusiness",
  avocat: "LegalService",
  immobilier: "RealEstateAgent",
  beaute: "BeautySalon",
  formation: "EducationalOrganization",
  association: "NGO",
  construction: "HomeAndConstructionBusiness",
  voyage: "TravelAgency",
  commerce: "Store",
  ecommerce: "OnlineStore",
};

/** Données structurées schema.org, limitées aux informations fournies par le client. */
export function structuredData(site: SiteConfig, key: SiteKey): Record<string, unknown> {
  const c = site.contact;
  const local = !!(c.address || c.phone);
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": SCHEMA_TYPES[site.identity.sector] ?? (local ? "LocalBusiness" : "Organization"),
    name: site.identity.name,
    url: siteBaseUrl(key),
  };
  const description = site.seo.description || site.identity.tagline;
  if (description) data.description = description;
  if (c.phone) data.telephone = c.phone;
  if (c.email) data.email = c.email;
  if (c.address) data.address = c.address;
  if (c.hours) data.openingHours = c.hours;
  if (site.identity.logo?.src) data.logo = absolute("", site.identity.logo.src);
  const sameAs = Object.values(c.socials).filter(Boolean);
  if (sameAs.length) data.sameAs = sameAs;
  return data;
}

/** Données structurées d'une page produit (prix et disponibilité réels de la boutique). */
export function productStructuredData(site: SiteConfig, key: SiteKey, product: PublicProduct, currency: string): Record<string, unknown> {
  const url = `${siteBaseUrl(key)}/produit/${product.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    url,
    ...(product.description ? { description: product.description.slice(0, 5000) } : {}),
    ...(product.images.length ? { image: product.images.map((src) => absolute("", src)) } : {}),
    ...(product.category ? { category: product.category } : {}),
    brand: { "@type": "Brand", name: site.identity.name },
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: currency,
      price: toDecimal(product.price, currency),
      availability: product.available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };
}

export function sitemapXml(site: SiteConfig, key: SiteKey, lastModified: Date, products: { slug: string; updatedAt: Date }[] = []): string {
  const base = siteBaseUrl(key);
  const urls = [
    ...site.pages.map((p) => `  <url><loc>${escapeXml(p.slug ? `${base}/${p.slug}` : base)}</loc><lastmod>${lastModified.toISOString()}</lastmod></url>`),
    ...products.map((p) => `  <url><loc>${escapeXml(`${base}/produit/${p.slug}`)}</loc><lastmod>${p.updatedAt.toISOString()}</lastmod></url>`),
  ].join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function robotsTxt(key: SiteKey): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${siteBaseUrl(key)}/sitemap.xml\n`;
}

function escapeXml(value: string): string {
  return value.replace(/[<>&'"]/g, (ch) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[ch]!);
}
