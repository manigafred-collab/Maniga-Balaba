import { SiteRenderer } from "@/renderer/SiteRenderer";
import type { SiteConfig } from "@/site/schema";

/**
 * Vignette réelle d'un site : le vrai moteur de rendu, réduit. Les liens et le
 * formulaire sont inertes (mode édition, sans interaction).
 */
export function TemplateThumb({ site, height = 320 }: { site: SiteConfig; height?: number }) {
  const home = site.pages[0];
  return (
    <div aria-hidden="true" inert className="relative overflow-hidden rounded-xl border border-line bg-white" style={{ height }}>
      <div className="pointer-events-none absolute left-0 top-0 origin-top-left" style={{ width: 1280, transform: "scale(0.3)" }}>
        <SiteRenderer site={{ ...site, contact: { ...site.contact, whatsapp: "" } }} page={{ ...home, sections: home.sections.slice(0, 3) }} mode="edit" />
      </div>
    </div>
  );
}
