import { Boxes, Check, Clock, MessageCircle, Palette, ShieldCheck, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { Fragment } from "react";
import Link from "next/link";
import { PLATFORM } from "@/config/platform";
import { BuildStory } from "@/components/landing/BuildStory";
import { Comparison, ForWhom, Honesty } from "@/components/landing/Differentiators";
import { HERO_EXAMPLES } from "@/components/landing/examples";
import { GenerateButton, generatorHref } from "@/components/landing/GenerateButton";
import { supportWhatsApp } from "@/components/landing/links";
import { MobileCta } from "@/components/landing/MobileCta";
import { PhoneShowcase } from "@/components/landing/PhoneShowcase";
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
  { icon: Boxes, title: "Une qualité professionnelle", text: "Mise en page soignée, lisible sur mobile, prête pour les moteurs de recherche. Et légère : un site d'exemple publié pèse environ 320 Ko (mesuré en 3G simulée, hors photos ajoutées)." },
];

const FAQ: [string, string][] = [
  [
    "Puis-je essayer sans créer de compte ?",
    "Oui. Sur la page d'essai, décrivez votre activité : le premier aperçu de votre site se construit aussitôt, dans votre navigateur. Le compte, gratuit, sert ensuite à faire rédiger vos textes par l'IA, à enregistrer et à publier.",
  ],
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

export default async function HomePage() {
  const loggedIn = Boolean(await currentSession());
  const story = previewModel(HERO_EXAMPLES[2]);
  const whatsapp = supportWhatsApp();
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
            {/* Vrais espaces entre les mots : le titre se lit « Décrivez votre idée. L'IA crée votre site. » (lecteurs d'écran, moteurs de recherche, copier-coller). */}
            {words.map((w, i) => (
              <Fragment key={`a${i}`}>
                {i > 0 && " "}
                <span className="word-in" style={{ animationDelay: `${i * 90}ms` }}>
                  {w}
                </span>
              </Fragment>
            ))}{" "}
            <br />
            {accent.map((w, i) => (
              <Fragment key={`b${i}`}>
                {i > 0 && " "}
                <span className="word-in text-gradient" style={{ animationDelay: `${(words.length + i) * 90 + 120}ms` }}>
                  {w}
                </span>
              </Fragment>
            ))}
          </h1>
          <p className="max-w-xl text-lg leading-relaxed text-fg-muted sm:text-xl">Créez un site internet professionnel à partir d&apos;une simple description, sans écrire une ligne de code.</p>
          <div className="mt-2 flex flex-col items-center gap-5">
            <GenerateButton loggedIn={loggedIn} id="cta-heros" />
            <ul className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-fg-muted">
              {["Gratuit pour commencer, sans carte bancaire", "Aucune ligne de code", "Vous relisez tout avant de publier"].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <Check aria-hidden="true" className="size-4 text-glow" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-6">
            <ForWhom />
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
          <BuildStory labels={story.summary.labels} host={story.summary.host} prompt={HERO_EXAMPLES[2]} model={story.summary.chips.find((c) => c.label === "Secteur")?.value ?? ""}>
            <PreviewSite site={story.site} />
          </BuildStory>
        </div>
      </section>

      {/* ------------------------------------------------------------ 3. zéro faux avis */}
      <section className="cv-auto py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-5">
          <Reveal className="mx-auto mb-12 max-w-2xl text-center">
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-glow">Un site honnête</p>
            <h2 className="font-grotesk text-4xl font-bold tracking-tight sm:text-5xl">Zéro faux avis. Zéro chiffre inventé.</h2>
            <p className="mt-4 text-lg text-fg-muted">
              Vos clients vous font confiance : votre site ne doit pas leur mentir. Ce que l&apos;IA ne sait pas reste [entre crochets], à compléter par vous avant de publier.
            </p>
          </Reveal>
          <Reveal>
            <Honesty />
          </Reveal>
        </div>
      </section>

      {/* ------------------------------------------------------------ 4. protéger les commandes */}
      <section className="cv-auto overflow-hidden border-t border-fg/5 bg-surface-2/60 py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-5">
          <Reveal className="mx-auto mb-14 max-w-2xl text-center">
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-glow">Paiement à la livraison</p>
            <h2 className="font-grotesk text-4xl font-bold tracking-tight sm:text-5xl">Protégez vos commandes.</h2>
            <p className="mt-4 text-lg text-fg-muted">
              Chaque fausse commande coûte un aller-retour et un colis bloqué. Confirmez par téléphone, repérez les doublons, bloquez les numéros abusifs et suivez l&apos;argent de vos livreurs, depuis votre téléphone.
            </p>
          </Reveal>
          <Reveal>
            <PhoneShowcase />
          </Reveal>
        </div>
      </section>

      {/* ------------------------------------------------------------ 5. comparaison */}
      <section className="cv-auto py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-5">
          <Reveal className="mb-10 max-w-2xl">
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-glow">Comparez</p>
            <h2 className="font-grotesk text-4xl font-bold tracking-tight sm:text-5xl">Trois façons d&apos;avoir un site.</h2>
            <p className="mt-4 text-lg text-fg-muted">Passer par un prestataire, le faire seul avec un outil classique, ou décrire votre activité en une phrase.</p>
          </Reveal>
          <Reveal>
            <Comparison name={PLATFORM.name} />
          </Reveal>
        </div>
      </section>

      {/* ------------------------------------------------------------ 6. avantages */}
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

      {/* ------------------------------------------------------------ 7. faq */}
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

      {/* ------------------------------------------------------------ 8. appel final */}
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
          <GenerateButton loggedIn={loggedIn} id="cta-final" />
          {whatsapp && (
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-fg-muted underline underline-offset-4 hover:text-fg">
              <MessageCircle aria-hidden="true" className="size-4 text-[#1f9d55]" />
              Une question ? Écrivez-nous sur WhatsApp
            </a>
          )}
        </Reveal>
      </section>
      <MobileCta href={generatorHref(loggedIn)} />
    </>
  );
}
