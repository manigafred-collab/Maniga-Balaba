import type { CSSProperties, ReactNode } from "react";
import type { Catalog } from "@/commerce/catalog";
import type { Image, Link, Section, SiteConfig } from "@/site/schema";
import { Reveal } from "./Reveal";
import { toneVars } from "./theme";

export interface RenderContext {
  site: SiteConfig;
  mode: "live" | "edit";
  /** Préfixe des liens internes ("" sur un site publié, "/preview/<id>" en aperçu privé). */
  basePath: string;
  /** Adresse d'envoi du formulaire de contact (sites publiés uniquement). */
  formAction?: string;
  formStatus?: "sent" | "error" | null;
  /** Produits et réglages publics de la boutique (sections « Produits », pages produit). */
  catalog?: Catalog;
}

export function animated(ctx: RenderContext): boolean {
  return ctx.mode === "live" && ctx.site.theme.animation !== "none";
}

/** Attributs de sélection pour l'éditeur visuel (absents des sites publiés). */
export function editable(ctx: RenderContext, sectionId: string, path: string): Record<string, string> {
  return ctx.mode === "edit" ? { "data-edit": `${sectionId}:${path}` } : {};
}

/** Résout un lien : chemins internes préfixés ; en mode édition, aucun lien ne navigue. */
export function linkProps(ctx: RenderContext, href: string): { href: string; "data-page-slug"?: string; target?: string; rel?: string } {
  if (href.startsWith("/")) {
    const slug = href.replace(/^\/+/, "").split(/[?#]/)[0];
    if (ctx.mode === "edit") return { href: "#", "data-page-slug": slug };
    return { href: `${ctx.basePath}/${slug}`.replace(/\/+$/, "") || "/" };
  }
  if (ctx.mode === "edit") return { href: "#" };
  if (/^https?:/i.test(href)) return { href, target: "_blank", rel: "noopener noreferrer" };
  return { href };
}

const HEADING: Record<SiteConfig["theme"]["style"], string> = {
  minimal: "font-semibold tracking-tight",
  editorial: "font-medium tracking-tight",
  bold: "font-extrabold tracking-tight",
};

export function Heading({
  ctx,
  level,
  className = "",
  children,
  edit,
}: {
  ctx: RenderContext;
  level: 1 | 2 | 3;
  className?: string;
  children: ReactNode;
  edit?: Record<string, string>;
}) {
  const style = ctx.site.theme.style;
  const size =
    level === 1
      ? style === "minimal"
        ? "text-4xl @3xl:text-6xl"
        : "text-4xl @3xl:text-6xl @5xl:text-7xl"
      : level === 2
        ? style === "minimal"
          ? "text-3xl @3xl:text-4xl"
          : "text-3xl @3xl:text-5xl"
        : "text-lg @3xl:text-xl";
  const Tag = `h${level}` as "h1" | "h2" | "h3";
  return (
    <Tag className={`[font-family:var(--font-heading)] leading-[1.08] text-balance ${size} ${HEADING[style]} ${className}`} {...edit}>
      {children}
    </Tag>
  );
}

export function Eyebrow({ ctx, children, edit }: { ctx: RenderContext; children: ReactNode; edit?: Record<string, string> }) {
  const editorial = ctx.site.theme.style === "editorial";
  return (
    <p
      className={editorial ? "text-xs font-semibold uppercase tracking-[0.2em] text-[var(--s-muted)]" : "text-sm font-semibold text-[var(--c-accent)]"}
      {...edit}
    >
      {children}
    </p>
  );
}

export function ButtonLink({
  ctx,
  link,
  variant = "primary",
  edit,
  onDark = false,
}: {
  ctx: RenderContext;
  link: Link;
  variant?: "primary" | "secondary";
  edit?: Record<string, string>;
  onDark?: boolean;
}) {
  const base =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius)] px-5 py-3 text-[15px] font-semibold transition-[transform,opacity] duration-200 hover:-translate-y-px hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2";
  const look =
    variant === "primary"
      ? "bg-[var(--s-btn)] text-[var(--s-on-btn)]"
      : onDark
        ? "border border-white/50 text-white"
        : "border border-[var(--s-line)] text-[var(--s-fg)]";
  return (
    <a className={`${base} ${look}`} {...linkProps(ctx, link.href)} {...edit}>
      {link.label}
    </a>
  );
}

export function SectionShell({
  ctx,
  section,
  children,
  className = "",
  bleed = false,
}: {
  ctx: RenderContext;
  section: Section;
  children: ReactNode;
  className?: string;
  bleed?: boolean;
}) {
  const style: CSSProperties = {
    ...toneVars(section.tone, ctx.site.theme.palette),
    background: "var(--s-bg)",
    color: "var(--s-fg)",
    paddingBlock: bleed ? undefined : "var(--pad)",
  };
  return (
    <section
      id={section.id}
      style={style}
      className={`relative scroll-mt-20 ${className}`}
      {...(ctx.mode === "edit" ? { "data-section": section.id, "data-section-type": section.type } : {})}
    >
      {bleed ? children : <div className="mx-auto w-full max-w-6xl px-5 @3xl:px-8">{children}</div>}
    </section>
  );
}

/** Enveloppe d'apparition : active seulement sur un site publié avec animations. */
export function Appear({ ctx, children, delay = 0, className }: { ctx: RenderContext; children: ReactNode; delay?: number; className?: string }) {
  if (!animated(ctx)) return <div className={className}>{children}</div>;
  const premium = ctx.site.theme.animation === "premium";
  return (
    <Reveal className={`reveal ${premium ? "reveal-premium" : ""} ${className ?? ""}`} delayMs={premium ? delay : 0}>
      {children}
    </Reveal>
  );
}

const PATTERN_PATHS: Record<NonNullable<Image["placeholder"]>["pattern"], ReactNode> = {
  waves: (
    <g fill="none" stroke="white" strokeOpacity="0.28" strokeWidth="2">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path key={i} d={`M0 ${70 + i * 40} C 100 ${40 + i * 40}, 200 ${110 + i * 40}, 400 ${60 + i * 40}`} />
      ))}
    </g>
  ),
  grid: (
    <g stroke="white" strokeOpacity="0.2">
      {[1, 2, 3, 4, 5, 6, 7].map((i) => (
        <path key={`v${i}`} d={`M${i * 50} 0V300`} />
      ))}
      {[1, 2, 3, 4, 5].map((i) => (
        <path key={`h${i}`} d={`M0 ${i * 50}H400`} />
      ))}
    </g>
  ),
  blob: (
    <g fill="white">
      <circle cx="290" cy="90" r="80" fillOpacity="0.18" />
      <circle cx="110" cy="220" r="110" fillOpacity="0.12" />
      <circle cx="330" cy="250" r="40" fillOpacity="0.22" />
    </g>
  ),
  stripes: (
    <g stroke="white" strokeOpacity="0.18" strokeWidth="14">
      {[-2, -1, 0, 1, 2, 3, 4, 5].map((i) => (
        <path key={i} d={`M${i * 70} 300L${i * 70 + 300} 0`} />
      ))}
    </g>
  ),
};

/** Image fournie par le client, ou illustration abstraite tant qu'il n'en a pas. */
export function Media({
  image,
  className = "",
  edit,
  eager = false,
}: {
  image?: Image;
  className?: string;
  edit?: Record<string, string>;
  eager?: boolean;
}) {
  const wrapper = `overflow-hidden rounded-[var(--radius)] ${className}`;
  if (image?.src) {
    return (
      <div className={wrapper} {...edit}>
        <img
          src={image.src}
          alt={image.alt}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          className="h-full w-full object-cover"
        />
      </div>
    );
  }
  const hue = image?.placeholder?.hue ?? 210;
  const pattern = image?.placeholder?.pattern ?? "waves";
  const id = `g${hue}${pattern}`;
  const label = image?.alt?.trim();
  return (
    <div className={wrapper} {...edit}>
      <svg
        viewBox="0 0 400 300"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
        {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      >
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={`hsl(${hue} 55% 68%)`} />
            <stop offset="1" stopColor={`hsl(${(hue + 35) % 360} 50% 38%)`} />
          </linearGradient>
        </defs>
        <rect width="400" height="300" fill={`url(#${id})`} />
        {PATTERN_PATHS[pattern]}
      </svg>
    </div>
  );
}

export function Paragraphs({ text, className = "", edit }: { text: string; className?: string; edit?: Record<string, string> }) {
  const parts = text.split(/\n{2,}/).filter((p) => p.trim());
  return (
    <div className={`flex flex-col gap-4 ${className}`} {...edit}>
      {parts.map((p, i) => (
        <p key={i} className="whitespace-pre-line">
          {p}
        </p>
      ))}
    </div>
  );
}

export function cardClass(ctx: RenderContext): string {
  const style = ctx.site.theme.style;
  if (style === "bold") return "rounded-[var(--radius)] bg-[var(--s-card)] shadow-[0_18px_40px_-24px_rgba(0,0,0,0.35)]";
  if (style === "editorial") return "rounded-[var(--radius)] border-t border-[var(--s-line)] pt-6";
  return "rounded-[var(--radius)] border border-[var(--s-line)] bg-[var(--s-card)]";
}
