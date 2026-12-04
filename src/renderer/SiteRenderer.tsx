import type { ReactNode } from "react";
import type { Catalog } from "@/commerce/catalog";
import { displayVersion } from "./typography";
import { Menu, MessageCircle } from "lucide-react";
import { PLATFORM } from "@/config/platform";
import { googleFontsUrl } from "@/site/fonts";
import type { Page, SiteConfig } from "@/site/schema";
import { linkProps, Media, type RenderContext } from "./primitives";
import { RenderSection } from "./sections";
import { themeVars, toneVars } from "./theme";

export interface SiteRendererProps {
  site: SiteConfig;
  page: Page;
  mode?: "live" | "edit";
  basePath?: string;
  formAction?: string;
  formStatus?: "sent" | "error" | null;
  catalog?: Catalog;
  /** Contenu principal à la place des sections (page produit). */
  main?: (ctx: RenderContext) => ReactNode;
  /** false : ne charge pas les polices Google (vignettes réduites). */
  loadFonts?: boolean;
}

/**
 * Moteur de rendu : assemble uniquement les composants autorisés à partir de la
 * configuration JSON. Aucun code venant de l'IA n'est exécuté. Les mises en page
 * réagissent à la largeur du conteneur (container queries) : le même rendu sert
 * le site publié et l'aperçu ordinateur / tablette / téléphone de l'atelier.
 */
export function SiteRenderer({ site: rawSite, page: rawPage, mode = "live", basePath = "", formAction, formStatus = null, catalog, main, loadFonts = true }: SiteRendererProps) {
  const { site, page } = displayVersion(rawSite, rawPage);
  const ctx: RenderContext = { site, mode, basePath, formAction, formStatus, catalog };
  const visible = page.sections.filter((s) => !s.hidden || mode === "edit");
  const firstId = visible[0]?.id;

  return (
    <div
      className={`@container min-h-full antialiased ${mode === "live" && site.theme.animation === "premium" ? "theme-premium" : ""}`}
      style={themeVars(site)}
      lang={site.identity.language}
    >
      {loadFonts && <link rel="stylesheet" href={googleFontsUrl([site.theme.fonts.heading, site.theme.fonts.body])} precedence="default" />}
      <SiteHeader ctx={ctx} page={page} />
      <main id="contenu">
        {main ? main(ctx) : visible.map((section) => (
          <div key={section.id} className={section.hidden ? "opacity-40" : undefined}>
            <RenderSection ctx={ctx} section={section} first={section.id === firstId} />
          </div>
        ))}
      </main>
      <SiteFooter ctx={ctx} />
      {site.contact.whatsapp && (
        <a
          {...(mode === "edit" ? { href: "#" } : { href: `https://wa.me/${site.contact.whatsapp.replace(/\D/g, "")}`, target: "_blank", rel: "noopener noreferrer" })}
          aria-label="Écrire sur WhatsApp"
          className="fixed bottom-5 right-5 z-30 flex size-14 items-center justify-center rounded-full bg-[#1f9d55] text-white shadow-lg transition-transform hover:scale-105"
        >
          <MessageCircle aria-hidden="true" className="size-6" />
        </a>
      )}
    </div>
  );
}

function Brand({ ctx }: { ctx: RenderContext }) {
  const { identity } = ctx.site;
  return (
    <a {...linkProps(ctx, "/")} className="flex min-h-11 items-center gap-3">
      {identity.logo?.src ? (
        <Media image={identity.logo} className="h-10 w-auto max-w-[200px] rounded-none! [&_img]:h-10 [&_img]:w-auto [&_img]:max-w-[200px] [&_img]:object-contain" eager />
      ) : null}
      {/* Le nom reste lisible par les lecteurs d'écran même quand le logo le contient. */}
      <span className={identity.logo?.src && identity.showName === false ? "sr-only" : "[font-family:var(--font-heading)] text-lg font-semibold tracking-tight"}>{identity.name}</span>
    </a>
  );
}

function SiteHeader({ ctx, page }: { ctx: RenderContext; page: Page }) {
  const nav = ctx.site.pages.filter((p) => p.showInNav);
  const contact = ctx.site.pages.find((p) => p.slug === "contact");
  const link = (p: Page) => (
    <a
      key={p.id}
      {...linkProps(ctx, `/${p.slug}`)}
      aria-current={p.id === page.id ? "page" : undefined}
      className={`rounded-[calc(var(--radius)*0.6)] px-3 py-2 text-[15px] transition-colors hover:bg-[var(--c-surface)] ${p.id === page.id ? "font-semibold" : "text-[var(--c-muted)]"}`}
    >
      {p.title}
    </a>
  );
  return (
    <header
      className="sticky top-0 z-40 border-b border-[var(--c-line)] backdrop-blur"
      style={{ background: "color-mix(in srgb, var(--c-bg) 88%, transparent)" }}
    >
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-3 @3xl:px-8">
        <Brand ctx={ctx} />
        <nav aria-label="Navigation principale" className="hidden items-center gap-1 @3xl:flex">
          {nav.map(link)}
          {contact && contact.id !== page.id && (
            <a
              {...linkProps(ctx, "/contact")}
              className="ml-2 rounded-[var(--radius)] bg-[var(--c-primary)] px-4 py-2.5 text-[15px] font-semibold text-[var(--c-on-primary)]"
            >
              Nous contacter
            </a>
          )}
        </nav>
        <details className="relative @3xl:hidden">
          <summary
            aria-label="Ouvrir le menu"
            className="flex size-11 cursor-pointer list-none items-center justify-center rounded-[var(--radius)] border border-[var(--c-line)] [&::-webkit-details-marker]:hidden"
          >
            <Menu aria-hidden="true" className="size-5" />
          </summary>
          <nav
            aria-label="Navigation principale"
            className="absolute right-0 mt-2 flex min-w-56 flex-col gap-1 rounded-[var(--radius)] border border-[var(--c-line)] p-2 shadow-xl"
            style={{ background: "var(--c-bg)" }}
          >
            {nav.map(link)}
          </nav>
        </details>
      </div>
    </header>
  );
}

function SiteFooter({ ctx }: { ctx: RenderContext }) {
  const { site } = ctx;
  const socials = Object.entries(site.contact.socials).filter(([, url]) => url);
  const labels: Record<string, string> = { facebook: "Facebook", instagram: "Instagram", linkedin: "LinkedIn", tiktok: "TikTok", x: "X" };
  return (
    <footer style={{ ...toneVars("dark", site.theme.palette), background: "var(--s-bg)", color: "var(--s-fg)" }}>
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-14 @3xl:grid-cols-3 @3xl:px-8">
        <div className="flex flex-col gap-2">
          <p className="[font-family:var(--font-heading)] text-xl font-semibold">{site.identity.name}</p>
          {site.identity.tagline && <p className="text-[var(--s-muted)]">{site.identity.tagline}</p>}
        </div>
        <nav aria-label="Pages du site" className="flex flex-col gap-2">
          {site.pages
            .filter((p) => p.showInNav)
            .map((p) => (
              <a key={p.id} {...linkProps(ctx, `/${p.slug}`)} className="text-[var(--s-muted)] hover:text-[var(--s-fg)]">
                {p.title}
              </a>
            ))}
        </nav>
        <div className="flex flex-col gap-2 text-[var(--s-muted)]">
          {site.contact.phone && <p>{site.contact.phone}</p>}
          {site.contact.email && <p>{site.contact.email}</p>}
          {site.contact.address && <p>{site.contact.address}</p>}
          {socials.length > 0 && (
            <p className="flex flex-wrap gap-3 pt-2">
              {socials.map(([key, url]) => (
                <a key={key} {...linkProps(ctx, url)} className="underline underline-offset-4 hover:text-[var(--s-fg)]">
                  {labels[key] ?? key}
                </a>
              ))}
            </p>
          )}
        </div>
      </div>
      <div className="border-t border-[var(--s-line)]">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap justify-between gap-3 px-5 py-5 text-sm text-[var(--s-muted)] @3xl:px-8">
          <span>
            © {new Date().getFullYear()} {site.identity.name}
          </span>
          {site.branding.showBadge && (
            <a href={ctx.mode === "edit" ? "#" : PLATFORM.url} className="hover:text-[var(--s-fg)]">
              Site créé avec {PLATFORM.name}
            </a>
          )}
        </div>
      </div>
    </footer>
  );
}
