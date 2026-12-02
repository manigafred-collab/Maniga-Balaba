import Link from "next/link";
import { PLATFORM } from "@/config/platform";
import { currentSession } from "@/server/auth/session";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 text-ink">
      <span aria-hidden="true" className="grid size-8 grid-cols-2 gap-0.5 overflow-hidden rounded-lg bg-indigo p-1.5">
        <span className="rounded-sm bg-saffron" />
        <span className="rounded-sm bg-white/90" />
        <span className="rounded-sm bg-white/90" />
        <span className="rounded-sm bg-saffron" />
      </span>
      <span className="font-display text-xl font-semibold tracking-tight">{PLATFORM.name}</span>
    </Link>
  );
}

export async function MarketingHeader() {
  const session = await currentSession();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-3.5">
        <Logo />
        <nav aria-label="Navigation du site" className="flex flex-wrap items-center gap-1 text-[15px]">
          {[
            ["/fonctionnalites", "Fonctionnalités"],
            ["/modeles", "Modèles"],
            ["/exemples", "Exemples"],
            ["/tarifs", "Tarifs"],
            ["/faq", "FAQ"],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="rounded-lg px-3 py-2 text-ink hover:bg-ink/5">
              {label}
            </Link>
          ))}
          {session ? (
            <Link href="/app" className="ml-2 rounded-xl bg-indigo px-4 py-2.5 font-semibold text-white hover:bg-indigo-dark">
              Mon espace
            </Link>
          ) : (
            <>
              <Link href="/connexion" className="rounded-lg px-3 py-2 text-ink hover:bg-ink/5">
                Connexion
              </Link>
              <Link href="/inscription" className="ml-1 rounded-xl bg-indigo px-4 py-2.5 font-semibold text-white hover:bg-indigo-dark">
                Créer mon site
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export function MarketingFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-3">
          <Logo />
          <p className="text-sm leading-relaxed text-muted">Des sites internet créés par l&apos;IA, modifiables sans coder.</p>
        </div>
        <nav aria-label="Produit" className="flex flex-col gap-2 text-sm">
          <p className="font-semibold">Produit</p>
          <Link href="/fonctionnalites" className="text-muted hover:text-ink">Fonctionnalités</Link>
          <Link href="/modeles" className="text-muted hover:text-ink">Modèles</Link>
          <Link href="/exemples" className="text-muted hover:text-ink">Exemples</Link>
          <Link href="/tarifs" className="text-muted hover:text-ink">Tarifs</Link>
        </nav>
        <nav aria-label="Aide" className="flex flex-col gap-2 text-sm">
          <p className="font-semibold">Aide</p>
          <Link href="/faq" className="text-muted hover:text-ink">Questions fréquentes</Link>
          <Link href="/contact" className="text-muted hover:text-ink">Contact</Link>
          <Link href="/signaler" className="text-muted hover:text-ink">Signaler un site</Link>
        </nav>
        <nav aria-label="Informations légales" className="flex flex-col gap-2 text-sm">
          <p className="font-semibold">Légal</p>
          <Link href="/legal/mentions-legales" className="text-muted hover:text-ink">Mentions légales</Link>
          <Link href="/legal/conditions" className="text-muted hover:text-ink">Conditions d&apos;utilisation</Link>
          <Link href="/legal/confidentialite" className="text-muted hover:text-ink">Confidentialité</Link>
        </nav>
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-6xl px-5 py-5 text-sm text-muted">© {new Date().getFullYear()} {PLATFORM.name}</p>
      </div>
    </footer>
  );
}
