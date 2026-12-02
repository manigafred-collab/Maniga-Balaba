import type { MetadataRoute } from "next";
import { PLATFORM } from "@/config/platform";
import { SECTORS } from "@/templates";

/** Plan du site de la plateforme (pages publiques et galerie de modèles). */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = PLATFORM.url.replace(/\/$/, "");
  const pages = ["", "/fonctionnalites", "/modeles", "/exemples", "/tarifs", "/faq", "/contact"];
  return [...pages.map((p) => ({ url: `${base}${p}` })), ...SECTORS.map((s) => ({ url: `${base}/modeles/${s.id}` }))];
}
