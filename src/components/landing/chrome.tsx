import { Menu } from "lucide-react";
import Link from "next/link";
import { PLATFORM } from "@/config/platform";
import { supportWhatsApp } from "./links";
import { MagneticLink } from "./Magnetic";

// En-tête volontairement épuré : le reste de la page reste accessible au défilement et par le pied de page.
const NAV = [["/#demo", "Démonstration"]] as const;

export function LandingLogo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 text-fg">
      <span aria-hidden="true" className="grid size-8 grid-cols-2 gap-0.5 overflow-hidden rounded-lg bg-gradient-to-br from-aurora to-[#4c1d95] p-1.5 shadow-[0_0_24px_rgba(124,58,237,0.6)]">
        <span className="rounded-sm bg-glow" />
        <span className="rounded-sm bg-white/90" />
        <span className="rounded-sm bg-white/90" />
        <span className="rounded-sm bg-glow" />
      </span>
      <span className="font-grotesk text-xl font-bold tracking-tight">{PLATFORM.name}</span>
    </Link>
  );
}

export function LandingHeader({ loggedIn }: { loggedIn: boolean }) {
  const cta = loggedIn ? { href: "/app", label: "Mon espace" } : { href: "/essai", label: "Créer mon site" };
  return (
    <header className="sticky top-0 z-50 border-b border-fg/5 bg-surface/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3">
        <LandingLogo />
        <div className="hidden items-center gap-2 lg:flex">
          <nav aria-label="Navigation principale" className="flex items-center gap-1 text-[15px]">
            {NAV.map(([href, label]) => (
              <a key={href} href={href} className="rounded-lg px-3 py-2 text-fg-muted transition hover:text-fg">
                {label}
              </a>
            ))}
          </nav>
          {!loggedIn && (
            <Link href="/connexion" className="rounded-lg px-3 py-2 text-[15px] text-fg-muted transition hover:text-fg">
              Connexion
            </Link>
          )}
          <MagneticLink href={cta.href} className="rounded-xl bg-fg px-4 py-2.5 text-[15px] font-semibold text-surface hover:bg-fg/90">
            {cta.label}
          </MagneticLink>
        </div>
        <details className="relative lg:hidden">
          <summary aria-label="Ouvrir le menu" className="flex size-11 cursor-pointer list-none items-center justify-center rounded-xl border border-fg/15 [&::-webkit-details-marker]:hidden">
            <Menu aria-hidden="true" className="size-5" />
          </summary>
          <nav aria-label="Navigation principale" className="glass absolute right-0 mt-2 flex w-64 flex-col gap-1 rounded-2xl bg-surface/95 p-2">
            {NAV.map(([href, label]) => (
              <a key={href} href={href} className="rounded-lg px-3 py-2.5 text-fg hover:bg-fg/5">
                {label}
              </a>
            ))}
            {!loggedIn && (
              <Link href="/connexion" className="rounded-lg px-3 py-2.5 text-fg hover:bg-fg/5">
                Connexion
              </Link>
            )}
            <Link href={cta.href} className="mt-1 rounded-xl bg-fg px-3 py-2.5 text-center font-semibold text-surface">
              {cta.label}
            </Link>
          </nav>
        </details>
      </div>
    </header>
  );
}

export function LandingFooter() {
  const whatsapp = supportWhatsApp();
  const col = (title: string, links: [string, string][]) => (
    <nav aria-label={title} className="flex flex-col gap-2.5 text-sm">
      <p className="font-semibold text-fg">{title}</p>
      {links.map(([href, label]) => (
        <Link key={href} href={href} className="text-fg-muted transition hover:text-fg">
          {label}
        </Link>
      ))}
    </nav>
  );
  return (
    <footer className="theme-night border-t border-fg/10 bg-surface text-fg">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="flex max-w-sm flex-col gap-4">
          <LandingLogo />
          <p className="text-sm leading-relaxed text-fg-muted">Des sites internet et des boutiques créés par l&apos;IA, modifiables sans coder, publiés en un clic.</p>
        </div>
        {col("Produit", [
          ["/essai", "Essai gratuit"],
          ["/fonctionnalites", "Fonctionnalités"],
          ["/modeles", "Modèles"],
          ["/exemples", "Exemples"],
        ])}
        {col("Aide", [
          ["/faq", "Questions fréquentes"],
          ["/contact", "Contact"],
          ...(whatsapp ? ([[whatsapp, "WhatsApp"]] as [string, string][]) : []),
          ["/signaler", "Signaler un site"],
        ])}
        {col("Légal", [
          ["/legal/conditions", "Conditions d'utilisation"],
          ["/legal/confidentialite", "Confidentialité"],
          ["/legal/mentions-legales", "Mentions légales"],
        ])}
      </div>
      <div className="border-t border-fg/10">
        <p className="mx-auto max-w-7xl px-5 py-5 text-sm text-fg-muted">
          © {new Date().getFullYear()} {PLATFORM.name}
        </p>
      </div>
    </footer>
  );
}
