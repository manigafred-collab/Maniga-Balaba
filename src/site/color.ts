import type { Palette } from "./schema";

// Contraste WCAG 2.x : utilisé pour garder des textes lisibles quel que soit le
// choix de couleur de l'utilisateur ou de l'IA.

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${[r, g, b].map((v) => clamp(v).toString(16).padStart(2, "0")).join("")}`;
}

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export function isDark(hex: string): boolean {
  return luminance(hex) < 0.18;
}

/** Mélange linéaire de deux couleurs (t = 0 → a, t = 1 → b). */
export function mix(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  return rgbToHex(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t);
}

/** Noir ou blanc, selon ce qui se lit le mieux sur le fond. */
export function readableOn(background: string): string {
  return contrastRatio(background, "#ffffff") >= contrastRatio(background, "#111111") ? "#ffffff" : "#111111";
}

/**
 * Corrige une palette pour que le texte (4,5:1), le texte secondaire (4,5:1)
 * et le texte sur la couleur principale restent lisibles.
 */
export function ensureReadable(palette: Palette): Palette {
  const next = { ...palette };
  if (contrastRatio(next.text, next.background) < 4.5) next.text = readableOn(next.background);
  if (contrastRatio(next.muted, next.background) < 4.5) {
    const target = readableOn(next.background);
    let t = 0.2;
    let muted = mix(next.muted, target, t);
    while (contrastRatio(muted, next.background) < 4.5 && t < 1) {
      t += 0.1;
      muted = mix(next.muted, target, t);
    }
    next.muted = muted;
  }
  if (contrastRatio(next.onPrimary, next.primary) < 4.5) next.onPrimary = readableOn(next.primary);
  return next;
}

/** Palette complète dérivée d'une couleur principale et d'un fond. */
export function paletteFrom(primary: string, background: string, accent?: string): Palette {
  const dark = isDark(background);
  const text = dark ? "#f4f4f2" : "#16181d";
  return ensureReadable({
    primary,
    onPrimary: readableOn(primary),
    background,
    surface: mix(background, dark ? "#ffffff" : "#000000", dark ? 0.07 : 0.035),
    text,
    muted: mix(text, background, 0.35),
    accent: accent ?? primary,
  });
}
