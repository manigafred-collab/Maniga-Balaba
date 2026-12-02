import type { CSSProperties } from "react";
import { mix, readableOn } from "@/site/color";
import { FONTS } from "@/site/fonts";
import type { Palette, Section, SiteConfig } from "@/site/schema";

// Le thème devient des variables CSS : un seul jeu de composants sert tous les
// sites, et chaque site garde ses couleurs, polices, arrondis et espacements.

const RADIUS = { none: "0px", sm: "6px", md: "12px", lg: "22px" } as const;
const PADDING = { compact: "3.25rem", normal: "5rem", airy: "7rem" } as const;

/** Propriétés CSS et variables personnalisées (--nom). */
type Vars = CSSProperties;
const vars = (values: Record<string, string | number>): Vars => values as Vars;

export function themeVars(site: SiteConfig): Vars {
  const { palette, fonts, radius, density } = site.theme;
  return vars({
    "--c-primary": palette.primary,
    "--c-on-primary": palette.onPrimary,
    "--c-bg": palette.background,
    "--c-surface": palette.surface,
    "--c-text": palette.text,
    "--c-muted": palette.muted,
    "--c-accent": palette.accent,
    "--c-line": mix(palette.background, palette.text, 0.14),
    "--font-heading": FONTS[fonts.heading].stack,
    "--font-body": FONTS[fonts.body].stack,
    "--radius": RADIUS[radius],
    "--pad": PADDING[density],
    background: palette.background,
    color: palette.text,
    fontFamily: FONTS[fonts.body].stack,
  });
}

/** Couleurs d'une section selon son ton : fond, texte, texte secondaire, bordures, cartes. */
export function toneVars(tone: Section["tone"], palette: Palette): Vars {
  switch (tone) {
    case "muted":
      return vars({
        "--s-bg": palette.surface,
        "--s-fg": palette.text,
        "--s-muted": palette.muted,
        "--s-card": palette.background,
        "--s-line": mix(palette.surface, palette.text, 0.14),
        "--s-btn": palette.primary,
        "--s-on-btn": palette.onPrimary,
      });
    case "primary": {
      const fg = palette.onPrimary;
      return vars({
        "--s-bg": palette.primary,
        "--s-fg": fg,
        "--s-muted": mix(fg, palette.primary, 0.22),
        "--s-card": mix(palette.primary, fg, 0.1),
        "--s-line": mix(palette.primary, fg, 0.3),
        "--s-btn": fg,
        "--s-on-btn": palette.primary,
      });
    }
    case "dark": {
      const bg = "#111317";
      return vars({
        "--s-bg": bg,
        "--s-fg": "#f3f3f1",
        "--s-muted": "#b9bdc6",
        "--s-card": "#1b1e24",
        "--s-line": "#2c3038",
        "--s-btn": palette.primary,
        "--s-on-btn": readableOn(palette.primary),
      });
    }
    default:
      return vars({
        "--s-bg": palette.background,
        "--s-fg": palette.text,
        "--s-muted": palette.muted,
        "--s-card": palette.surface,
        "--s-line": mix(palette.background, palette.text, 0.14),
        "--s-btn": palette.primary,
        "--s-on-btn": palette.onPrimary,
      });
  }
}
