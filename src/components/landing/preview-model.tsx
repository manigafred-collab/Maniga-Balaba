import { SECTION_LABELS } from "@/editor/defaults";
import { analyzeHeuristic } from "@/engine/express/analyze";
import { SiteRenderer } from "@/renderer/SiteRenderer";
import { googleFontsUrl } from "@/site/fonts";
import type { SiteConfig } from "@/site/schema";
import { composeSite, hashString, SECTORS_BY_ID } from "@/templates";
import type { PreviewSummary } from "./examples";

// Premier aperçu tel que le moteur Express le calcule (analyse du texte puis
// assemblage du modèle), avant la rédaction des textes par l'IA. Partagé par le
// rendu serveur et par l'aperçu en direct du héros (chargé à la demande).

export const PREVIEW_SECTIONS = 4;

function slug(text: string): string {
  return (
    text
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "votre-site"
  );
}

export function previewModel(prompt: string, name?: string): { site: SiteConfig; summary: PreviewSummary } {
  const a = analyzeHeuristic(prompt, name ? { name } : {});
  const site = composeSite({
    name: a.name,
    city: a.city,
    sector: a.sector,
    language: a.language,
    contact: { email: a.contact.email ?? "", phone: a.contact.phone ?? "", whatsapp: "", address: a.contact.address ?? "" },
    seed: hashString(`${prompt}|${a.name}`),
    animation: "none",
    colors: a.colors,
  });
  const home = site.pages[0];
  const p = site.theme.palette;
  const chips = [
    { label: "Secteur", value: SECTORS_BY_ID[a.sector].label },
    ...(a.city ? [{ label: "Ville", value: a.city }] : []),
    { label: "Couleurs", value: a.colors ? "d'après votre texte" : "choisies pour le secteur", swatches: [p.primary, p.accent, p.background] },
    { label: "Pages", value: site.pages.map((page) => page.title).join(" · ") },
  ];
  return {
    site,
    summary: {
      signature: JSON.stringify([a.sector, a.name, a.city, a.language, p.primary, p.accent, p.background]),
      labels: home.sections.slice(0, PREVIEW_SECTIONS).map((s) => SECTION_LABELS[s.type]),
      chips,
      host: `${slug(a.name)}.exemple`,
      fontsHref: googleFontsUrl([site.theme.fonts.heading, site.theme.fonts.body]),
      pending: /\[[^\]]{3,}\]/.test(JSON.stringify(home.sections[0] ?? {})),
    },
  };
}

/** Rendu réduit d'un site : vrai moteur de rendu, sans polices externes ni interactions. */
export function PreviewSite({ site, sections = PREVIEW_SECTIONS }: { site: SiteConfig; sections?: number }) {
  const home = site.pages[0];
  return <SiteRenderer site={{ ...site, contact: { ...site.contact, whatsapp: "" } }} page={{ ...home, sections: home.sections.slice(0, sections) }} mode="edit" loadFonts={false} />;
}
