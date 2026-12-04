import { Boxes, Check, Clock, Palette, ShieldCheck, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CREDIT_COSTS, planPrices, PLANS } from "@/config/plans";
import { PLATFORM } from "@/config/platform";
import { BuildStory } from "@/components/landing/BuildStory";
import { HERO_EXAMPLES } from "@/components/landing/examples";
import { HeroPrompt } from "@/components/landing/HeroPrompt";
import { HeroStudio } from "@/components/landing/HeroStudio";
import { MobileCta } from "@/components/landing/MobileCta";
import { PreviewFonts } from "@/components/landing/PreviewFonts";
import { Reveal } from "@/components/landing/Reveal";
import { previewModel, PreviewSite } from "@/components/landing/preview-model";
import { currentSession } from "@/server/auth/session";

export const metadata: Metadata = {
  title: { absolute: `${PLATFORM.name} · Décrivez votre idée, l'IA crée votre site` },
  description: "Créez un site internet professionnel ou une boutique à partir d'une simple description, sans écrire une ligne de code. Modifiez en un clic, publiez en un clic.",
  openGraph: {
    title: `${PLATFORM.name} · Décrivez votre idée, l'IA crée votre site`,
    description: "Un site professionnel à partir d'une simple description, sans code.",
    type: "website",
  },
};

const BENEFITS = [
  { icon: Clock, title: "Du temps gagné", text: "Un site complet à relire au lieu d'une page blanche. Vous ajustez, vous ne partez pas de zéro." },
  { icon: Sparkles, title: "La simplicité", text: "Aucune ligne de code, aucun logiciel à installer. Un navigateur suffit, même sur téléphone." },
  { icon: ShieldCheck, title: "L'autonomie", text: "Modifiez textes, photos et prix quand vous le voulez, sans attendre un prestataire." },
  { icon: Palette, title: "La personnalisation", text: "Vos couleurs, vos polices, vos pages, vos sections : le site vous ressemble." },
  { icon: Boxes, title: "Une qualité professionnelle", text: "Mise en page soignée, rapide à charger, lisible sur mobile, prête pour les moteurs de recherche." },
];

const FAQ: [string, string][] = [
  ["Faut-il des connaissances techniques ?", "Non. Vous décrivez votre activité en quelques phrases, puis vous modifiez le site en cliquant dessus ou en écrivant à l'assistant. Aucun code, aucune installation."],
  [
    "Combien de temps prend la génération ?",
    "La mise en page s'affiche dès le début ; l'IA rédige ensuite les textes page par page. Notre objectif est un site vitrine complet en moins de deux minutes ; les temps réels sont mesurés et peuvent varier selon la charge et votre connexion.",
  ],
  ["Puis-je personnaliser mon site ?", "Oui : textes, images, logo, couleurs, polices, pages et sections. Vous pouvez aussi demander une modification à l'assistant, puis l'accepter ou l'annuler."],
  ["Où mon site est-il hébergé ?", `Chez ${PLATFORM.name} : rien à installer ni à maintenir. Votre site est servi en HTTPS, à une adresse gratuite ou à votre propre nom de domaine.`],
  ["Puis-je utiliser mon propre nom de domaine ?", "Oui, à partir de l'offre Starter. Vous ajoutez un enregistrement DNS chez votre registraire ; la plateforme le vérifie."],
  [
    "Comment se passent les paiements ?",
    "L'offre gratuite ne demande aucun moyen de paiement. Sur votre boutique, vos clients commandent et paient à la livraison ; le paiement en ligne (Mobile Money, carte) n'est pas encore disponible sur les boutiques.",
  ],
  ["À qui appartiennent les contenus ?", "Vous restez responsable de ce que vous publiez, y compris des textes proposés par l'IA que vous validez. Vos textes, photos et logo ne servent qu'à créer et afficher votre site."],
  [
    "Quelles sont les limites de la plateforme ?",
    "Les sites sont construits avec des sections prêtes à l'emploi : pas de code sur mesure. L'IA n'invente ni avis, ni chiffres, ni prix : ce qu'elle ignore reste [entre crochets], à compléter avant de publier. Relisez toujours votre site avant de le mettre en ligne.",
  ],
];

const fmt = new Intl.NumberFormat("fr-FR");

export default async function HomePage() {
  const loggedIn = Boolean(await currentSession());
  const story = previewModel(HERO_EXAMPLES[2]);
  const prices = planPrices();
  const words = "Décrivez votre idée.".split(" ");
  const accent = "L'IA crée votre site.".split(" ");

  return (
    <>
      <PreviewFonts href={story.summary.fontsHref} />
      {/* ------------------------------------------------------------ 1. hero */}
      <section className="relative isolate overflow-hidden">
        <div aria-hidden="true" className="mesh -z-10">
          <span className="left-[8%] top-[6%] h-[420px] w-[420px] bg-aurora/60" />
          <span className="right-[6%] top-[18%] h-[360px] w-[360px] bg-halo/40 [animation-delay:-6s]" />
          <span className="bottom-[4%] left-[35%] h-[300px] w-[480px] bg-aurora-deep/70 [animation-delay:-12s]" />
        </div>
        <div aria-hidden="true" className="grid-fade absolute inset-0 -z-10" />
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-7 px-5 pb-20 pt-14 text-center sm:pt-20 lg:pb-28 lg:pt-24">
          <p className="glass inline-flex w-fit items-center gap-2 rounded-full px-3.5 py-1.5 text-sm text-fg-muted">
            <span className="size-2 rounded-full bg-halo shadow-[0_0_12px_#22d3ee]" />
            Générateur de sites par IA
          </p>
          <h1 className="font-grotesk text-[2.6rem] font-bold leading-[1.04] tracking-[-0.035em] sm:text-6xl lg:text-7xl">
            {words.map((w, i) => (
              <span key={i} className="word-in mr-[0.25em] last:mr-0" style={{ animationDelay: `${i * 90}ms` }}>
                {w}
              </span>
            ))}
            <br />
            {accent.map((w, i) => (
              <span key={i} className="word-in text-gradient mr-[0.25em] last:mr-0" style={{ animationDelay: `${(words.length + i) * 90 + 120}ms` }}>
                {w}
              </span>
            ))}
          </h1>
          <p className="max-w-xl text-lg leading-relaxed text-fg-muted sm:text-xl">Créez un site internet professionnel à partir d&apos;une simple description, sans écrire une ligne de code.</p>
          <div className="mt-2 w-full text-left">
            <HeroStudio loggedIn={loggedIn} />
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ 2. démonstration : comment ça marche */}
      <section id="demo" className="relative scroll-mt-20 border-t border-fg/5 bg-surface-2/60 py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-5">
          <Reveal className="max-w-2xl">
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-glow">Comment ça marche</p>
            <h2 className="font-grotesk text-4xl font-bold tracking-tight sm:text-5xl">D&apos;une phrase à un site, sous vos yeux.</h2>
            <p className="mt-4 text-lg text-fg-muted">Faites défiler : le site se construit au rythme de votre lecture. C&apos;est le premier aperçu que le moteur calcule réellement pour cette description.</p>
          </Reveal>
          <BuildStory labels={story.summary.labels} host={story.summary.host} prompt={HERO_EXAMPLES[2]}>
            <PreviewSite site={story.site} />
          </BuildStory>
        </div>
      </section>

      {/* ------------------------------------------------------------ 3. avantages */}
      <section className="cv-auto relative overflow-hidden border-t border-fg/5 py-16 sm:py-24">
        <div aria-hidden="true" className="absolute left-1/2 top-0 -z-10 h-[500px] w-[900px] -translate-x-1/2 rounded-full bg-aurora/15 blur-3xl" />
        <div className="mx-auto max-w-7xl px-5">
          <Reveal className="mx-auto mb-14 max-w-2xl text-center">
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-glow">Pourquoi {PLATFORM.name}</p>
            <h2 className="font-grotesk text-4xl font-bold tracking-tight sm:text-5xl">Votre site, sans le casse-tête.</h2>
            <p className="mt-4 text-lg text-fg-muted">Plus besoin de choisir entre un prestataire coûteux et des heures perdues sur un outil compliqué.</p>
          </Reveal>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {BENEFITS.map(({ icon: Icon, title, text }, i) => (
              <Reveal as="li" key={title} delay={i * 80} className="flex gap-4 rounded-2xl border border-fg/10 p-5 sm:flex-col sm:gap-3 sm:p-6">
                <Icon aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-aurora" />
                <div className="flex flex-col gap-1.5 sm:gap-3">
                  <h3 className="font-semibold">{title}</h3>
                  <p className="text-sm leading-relaxed text-fg-muted">{text}</p>
                </div>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      {/* ------------------------------------------------------------ 4. tarifs */}
      <section id="tarifs" className="cv-auto scroll-mt-20 border-t border-fg/5 bg-surface-2/60 py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-5">
          <Reveal className="mb-12 max-w-2xl">
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-glow">Tarifs</p>
            <h2 className="font-grotesk text-4xl font-bold tracking-tight sm:text-5xl">Commencez gratuitement.</h2>
            <p className="mt-4 text-lg text-fg-muted">
              Une génération de site coûte {CREDIT_COSTS.expressGeneration} crédits, une modification par l&apos;assistant {CREDIT_COSTS.aiEdit} crédit. Changez d&apos;offre quand vous voulez.
            </p>
          </Reveal>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Object.values(PLANS).map((plan, i) => {
              const price = prices[plan.id];
              const l = plan.limits;
              const highlight = plan.id === "pro";
              const rows = [
                `${l.projects} site${l.projects > 1 ? "s" : ""}, ${l.pagesPerSite} pages par site`,
                `${l.monthlyCredits} crédits par mois`,
                `${fmt.format(l.products)} produits par boutique`,
                l.customDomains ? `${l.customDomains} domaine${l.customDomains > 1 ? "s" : ""} personnel${l.customDomains > 1 ? "s" : ""}` : "Adresse gratuite",
                `${l.members} membre${l.members > 1 ? "s" : ""} d'équipe`,
                l.removeBadge ? "Sans mention de la plateforme" : `Mention « Site créé avec ${PLATFORM.name} »`,
              ];
              return (
                <Reveal as="li" key={plan.id} delay={i * 80}>
                  <div className={`relative flex h-full flex-col gap-5 rounded-2xl p-6 ${highlight ? "border border-aurora/70 bg-gradient-to-b from-aurora/20 to-surface shadow-[0_30px_80px_-30px_rgba(124,58,237,0.8)]" : "glass"}`}>
                    {highlight && <span className="absolute -top-3 left-6 rounded-full bg-aurora px-3 py-1 text-xs font-semibold text-white">Le plus complet pour vendre</span>}
                    <div>
                      <h3 className="font-grotesk text-xl font-bold">{plan.name}</h3>
                      <p className="text-sm text-fg-muted">{plan.pitch}</p>
                    </div>
                    <p className="min-h-10">
                      {plan.id === "free" ? (
                        <>
                          <span className="font-grotesk text-4xl font-bold">0</span> <span className="text-fg-muted">pour toujours</span>
                        </>
                      ) : price ? (
                        <>
                          <span className="font-grotesk text-4xl font-bold">{fmt.format(price.amount)}</span>{" "}
                          <span className="text-fg-muted">
                            {price.currency} / {price.period}
                          </span>
                        </>
                      ) : (
                        <span className="text-lg font-semibold text-fg-muted">Tarif à venir</span>
                      )}
                    </p>
                    <ul className="flex flex-col gap-2.5 text-sm">
                      {rows.map((r) => (
                        <li key={r} className="flex gap-2">
                          <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-glow" />
                          {r}
                        </li>
                      ))}
                    </ul>
                    <Link
                      href={loggedIn ? "/app/abonnement" : "/inscription"}
                      className={`mt-auto rounded-xl py-3 text-center font-semibold transition ${highlight ? "bg-fg text-surface hover:bg-fg/90" : "border border-fg/15 hover:border-glow/60"}`}
                    >
                      {plan.id === "free" ? "Commencer gratuitement" : price ? `Choisir ${plan.name}` : "Créer mon compte"}
                    </Link>
                  </div>
                </Reveal>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ------------------------------------------------------------ 5. faq */}
      <section id="faq" className="cv-auto scroll-mt-20 py-16 sm:py-24">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <Reveal>
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-glow">Questions fréquentes</p>
            <h2 className="font-grotesk text-4xl font-bold tracking-tight sm:text-5xl">Vos questions, nos réponses.</h2>
            <p className="mt-4 text-fg-muted">
              Une autre question ?{" "}
              <Link href="/contact" className="font-semibold text-fg underline underline-offset-4">
                Écrivez-nous
              </Link>
              .
            </p>
          </Reveal>
          <div className="flex flex-col gap-3">
            {FAQ.map(([q, a]) => (
              <details key={q} className="glass group rounded-2xl px-5 py-4 open:border-aurora/40">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                  {q}
                  <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full border border-fg/15 text-fg-muted transition group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 leading-relaxed text-fg-muted">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ 6. appel final */}
      <section className="relative isolate overflow-hidden border-t border-fg/5 py-16 sm:py-24">
        <div aria-hidden="true" className="mesh -z-10 opacity-60">
          <span className="left-[20%] top-[10%] h-[360px] w-[360px] bg-aurora/60" />
          <span className="right-[15%] top-[30%] h-[300px] w-[300px] bg-halo/45 [animation-delay:-8s]" />
        </div>
        <Reveal className="mx-auto flex max-w-3xl flex-col items-center gap-6 px-5 text-center">
          <h2 className="font-grotesk text-4xl font-bold tracking-tight sm:text-6xl">
            Votre site commence <span className="text-gradient">par une phrase.</span>
          </h2>
          <p className="text-lg text-fg-muted">Décrivez votre activité maintenant. Vous relirez, ajusterez et publierez quand vous serez prêt.</p>
          <div className="w-full text-left">
            <HeroPrompt loggedIn={loggedIn} id="prompt-final" />
          </div>
        </Reveal>
      </section>
      <MobileCta />
    </>
  );
}
