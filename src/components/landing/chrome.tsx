import { Menu } from "lucide-react";
import Link from "next/link";
import { PLATFORM } from "@/config/platform";
import { MagneticLink } from "./Magnetic";

const NAV = [
  ["#demo", "Démonstration"],
  ["#fonctionnalites", "Fonctionnalités"],
  ["/modeles", "Modèles"],
  ["#tarifs", "Tarifs"],
  ["#faq", "FAQ"],
] as const;

export function LandingLogo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 text-frost">
      <span aria-hidden="true" className="grid size-8 grid-cols-2 gap-0.5 overflow-hidden rounded-lg bg-gradient-to-br from-aurora to-[#4c1d95] p-1.5 shadow-[0_0_24px_rgba(124,58,237,0.6)]">
        <span className="rounded-sm bg-glow" />
        <span className="rounded-sm bg-white/90" />
        <span className="rounded-sm bg-white/90" />
        <span className="rounded-sm bg-glow" />
      </span>
      <span className="font-[family-name:var(--font-grotesk)] text-xl font-bold tracking-tight">{PLATFORM.name}</span>
    </Link>
  );
}

export function LandingHeader({ loggedIn }: { loggedIn: boolean }) {
  const cta = loggedIn ? { href: "/app", label: "Mon espace" } : { href: "/inscription", label: "Créer mon site" };
  return (
    <header className="sticky top-0 z-50 border-b border-white/5 bg-night/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3">
        <LandingLogo />
        <nav aria-label="Navigation principale" className="hidden items-center gap-1 text-[15px] lg:flex">
          {NAV.map(([href, label]) => (
            <a key={href} href={href} className="rounded-lg px-3 py-2 text-mist transition hover:text-frost">
              {label}
            </a>
          ))}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          {!loggedIn && (
            <Link href="/connexion" className="rounded-lg px-3 py-2 text-[15px] text-mist transition hover:text-frost">
              Connexion
            </Link>
          )}
          <MagneticLink href={cta.href} className="rounded-xl bg-frost px-4 py-2.5 text-[15px] font-semibold text-night hover:bg-white">
            {cta.label}
          </MagneticLink>
        </div>
        <details className="relative lg:hidden">
          <summary aria-label="Ouvrir le menu" className="flex size-11 cursor-pointer list-none items-center justify-center rounded-xl border border-white/15 [&::-webkit-details-marker]:hidden">
            <Menu aria-hidden="true" className="size-5" />
          </summary>
          <nav aria-label="Navigation principale" className="glass absolute right-0 mt-2 flex w-64 flex-col gap-1 rounded-2xl bg-night/95 p-2">
            {NAV.map(([href, label]) => (
              <a key={href} href={href} className="rounded-lg px-3 py-2.5 text-frost hover:bg-white/10">
                {label}
              </a>
            ))}
            {!loggedIn && (
              <Link href="/connexion" className="rounded-lg px-3 py-2.5 text-frost hover:bg-white/10">
                Connexion
              </Link>
            )}
            <Link href={cta.href} className="mt-1 rounded-xl bg-frost px-3 py-2.5 text-center font-semibold text-night">
              {cta.label}
            </Link>
          </nav>
        </details>
      </div>
    </header>
  );
}

export function LandingFooter() {
  const col = (title: string, links: [string, string][]) => (
    <nav aria-label={title} className="flex flex-col gap-2.5 text-sm">
      <p className="font-semibold text-frost">{title}</p>
      {links.map(([href, label]) => (
        <Link key={href} href={href} className="text-mist transition hover:text-frost">
          {label}
        </Link>
      ))}
    </nav>
  );
  return (
    <footer className="border-t border-white/10 bg-night">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="flex max-w-sm flex-col gap-4">
          <LandingLogo />
          <p className="text-sm leading-relaxed text-mist">Des sites internet et des boutiques créés par l&apos;IA, modifiables sans coder, publiés en un clic.</p>
        </div>
        {col("Produit", [
          ["/fonctionnalites", "Fonctionnalités"],
          ["/modeles", "Modèles"],
          ["/exemples", "Exemples"],
          ["/tarifs", "Tarifs"],
        ])}
        {col("Aide", [
          ["/faq", "Questions fréquentes"],
          ["/contact", "Contact"],
          ["/signaler", "Signaler un site"],
        ])}
        {col("Légal", [
          ["/legal/conditions", "Conditions d'utilisation"],
          ["/legal/confidentialite", "Confidentialité"],
          ["/legal/mentions-legales", "Mentions légales"],
        ])}
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-5 py-5 text-sm text-mist">
          © {new Date().getFullYear()} {PLATFORM.name}
        </p>
      </div>
    </footer>
  );
}
