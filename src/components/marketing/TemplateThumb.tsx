import { SiteRenderer } from "@/renderer/SiteRenderer";
import type { SiteConfig } from "@/site/schema";

/**
 * Vignette réelle d'un site : le vrai moteur de rendu, réduit. Les liens et le
 * formulaire sont inertes (mode édition, sans interaction). Sans polices
 * externes : à cette taille, elles ne changent rien et ralentiraient la page.
 */
export function TemplateThumb({ site, height = 320, scale = 0.3, sections = 3, className = "" }: { site: SiteConfig; height?: number; scale?: number; sections?: number; className?: string }) {
  const home = site.pages[0];
  return (
    <div aria-hidden="true" inert className={`relative overflow-hidden rounded-xl border border-line bg-white ${className}`} style={{ height }}>
      <div className="pointer-events-none absolute left-0 top-0 origin-top-left" style={{ width: 1280, transform: `scale(${scale})` }}>
        <SiteRenderer site={{ ...site, contact: { ...site.contact, whatsapp: "" } }} page={{ ...home, sections: home.sections.slice(0, sections) }} mode="edit" loadFonts={false} />
      </div>
    </div>
  );
}
