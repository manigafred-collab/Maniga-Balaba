import type { FontId } from "./constants";

export interface FontDef {
  id: FontId;
  label: string;
  /** Pile CSS complète. */
  stack: string;
  /** Paramètre « family » de Google Fonts css2. */
  google: string;
  kind: "sans" | "serif";
}

export const FONTS: Record<FontId, FontDef> = {
  inter: { id: "inter", label: "Inter", stack: "'Inter', system-ui, sans-serif", google: "Inter:wght@400;500;600;700", kind: "sans" },
  manrope: { id: "manrope", label: "Manrope", stack: "'Manrope', system-ui, sans-serif", google: "Manrope:wght@400;500;600;700;800", kind: "sans" },
  "dm-sans": { id: "dm-sans", label: "DM Sans", stack: "'DM Sans', system-ui, sans-serif", google: "DM+Sans:wght@400;500;600;700", kind: "sans" },
  "space-grotesk": { id: "space-grotesk", label: "Space Grotesk", stack: "'Space Grotesk', system-ui, sans-serif", google: "Space+Grotesk:wght@400;500;600;700", kind: "sans" },
  outfit: { id: "outfit", label: "Outfit", stack: "'Outfit', system-ui, sans-serif", google: "Outfit:wght@400;500;600;700", kind: "sans" },
  sora: { id: "sora", label: "Sora", stack: "'Sora', system-ui, sans-serif", google: "Sora:wght@400;500;600;700", kind: "sans" },
  poppins: { id: "poppins", label: "Poppins", stack: "'Poppins', system-ui, sans-serif", google: "Poppins:wght@400;500;600;700", kind: "sans" },
  montserrat: { id: "montserrat", label: "Montserrat", stack: "'Montserrat', system-ui, sans-serif", google: "Montserrat:wght@400;500;600;700", kind: "sans" },
  archivo: { id: "archivo", label: "Archivo", stack: "'Archivo', system-ui, sans-serif", google: "Archivo:wght@400;500;600;700;800", kind: "sans" },
  playfair: { id: "playfair", label: "Playfair Display", stack: "'Playfair Display', Georgia, serif", google: "Playfair+Display:wght@500;600;700", kind: "serif" },
  fraunces: { id: "fraunces", label: "Fraunces", stack: "'Fraunces', Georgia, serif", google: "Fraunces:wght@500;600;700", kind: "serif" },
  cormorant: { id: "cormorant", label: "Cormorant Garamond", stack: "'Cormorant Garamond', Georgia, serif", google: "Cormorant+Garamond:wght@500;600;700", kind: "serif" },
  lora: { id: "lora", label: "Lora", stack: "'Lora', Georgia, serif", google: "Lora:wght@400;500;600;700", kind: "serif" },
  "libre-baskerville": { id: "libre-baskerville", label: "Libre Baskerville", stack: "'Libre Baskerville', Georgia, serif", google: "Libre+Baskerville:wght@400;700", kind: "serif" },
};

/** URL Google Fonts pour les polices d'un thème (une seule requête, display=swap). */
export function googleFontsUrl(ids: FontId[]): string {
  const families = [...new Set(ids)].map((id) => `family=${FONTS[id].google}`).join("&");
  return `https://fonts.googleapis.com/css2?${families}&display=swap`;
}
