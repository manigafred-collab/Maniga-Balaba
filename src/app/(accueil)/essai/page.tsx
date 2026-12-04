import type { Metadata } from "next";
import { SECTOR_EXAMPLES } from "@/components/landing/examples";
import { TrialStudio } from "@/components/landing/TrialStudio";
import { PLATFORM } from "@/config/platform";
import { currentSession } from "@/server/auth/session";

export const metadata: Metadata = {
  title: { absolute: `Essai gratuit, sans compte · ${PLATFORM.name}` },
  description: "Décrivez votre activité et voyez tout de suite le premier aperçu de votre site, sans créer de compte.",
};

export default async function TrialPage({ searchParams }: { searchParams: Promise<{ exemple?: string }> }) {
  const { exemple } = await searchParams;
  const loggedIn = Boolean(await currentSession());
  const initial = SECTOR_EXAMPLES.find((e) => e.id === exemple)?.text ?? "";

  return (
    <section className="relative isolate overflow-hidden">
      <div aria-hidden="true" className="mesh -z-10 opacity-70">
        <span className="left-[4%] top-[2%] h-[380px] w-[380px] bg-aurora/50" />
        <span className="right-[4%] top-[10%] h-[320px] w-[320px] bg-halo/40 [animation-delay:-6s]" />
      </div>
      <div className="mx-auto max-w-7xl px-5 pb-20 pt-12 sm:pt-16">
        <div className="mb-10 max-w-2xl">
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-glow">Essai gratuit · sans compte</p>
          <h1 className="font-grotesk text-4xl font-bold tracking-tight sm:text-5xl">Voyez votre site avant de créer un compte.</h1>
          <p className="mt-4 text-lg leading-relaxed text-fg-muted">
            Décrivez votre activité : le moteur choisit le modèle de votre métier, vos couleurs et vos pages, puis construit votre premier aperçu sous vos yeux.
          </p>
        </div>
        <TrialStudio loggedIn={loggedIn} initialText={initial} />
      </div>
    </section>
  );
}
