import { Bot, Boxes, Check, Clock, Eye, Laptop, MousePointerClick, Palette, Rocket, Search, ShieldCheck, ShoppingBag, Sparkles, Users, Wand2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CREDIT_COSTS, planPrices, PLANS } from "@/config/plans";
import { PLATFORM } from "@/config/platform";
import { DemoSwitcher } from "@/components/landing/DemoSwitcher";
import { HeroPrompt } from "@/components/landing/HeroPrompt";
import { HeroShowcase } from "@/components/landing/HeroShowcase";
import { MagneticLink } from "@/components/landing/Magnetic";
import { PreviewFonts } from "@/components/landing/PreviewFonts";
import { Reveal } from "@/components/landing/Reveal";
import { ScaledFrame } from "@/components/landing/ScaledFrame";
import { analyzeHeuristic } from "@/engine/express/analyze";
import { SiteRenderer } from "@/renderer/SiteRenderer";
import { googleFontsUrl } from "@/site/fonts";
import type { SiteConfig } from "@/site/schema";
import type { SectorId } from "@/site/constants";
import { composeSite, demoSite, hashString, SECTORS_BY_ID } from "@/templates";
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

/** Rendu réduit d'un site : vrai moteur de rendu, sans polices externes ni interactions. */
function Preview({ site, sections = 3 }: { site: SiteConfig; sections?: number }) {
  const home = site.pages[0];
  return <SiteRenderer site={{ ...site, contact: { ...site.contact, whatsapp: "" } }} page={{ ...home, sections: home.sections.slice(0, sections) }} mode="edit" loadFonts={false} />;
}

/**
 * Premier aperçu que le moteur Express produit pour une description, avant la rédaction des
 * textes par l'IA. Le nom est fourni ici ; dans le vrai parcours, l'IA l'extrait de la description.
 */
function firstPreview(prompt: string, name: string): SiteConfig {
  const a = analyzeHeuristic(prompt, { name });
  return composeSite({
    name: a.name,
    city: a.city,
    sector: a.sector,
    language: a.language,
    contact: { email: a.contact.email ?? "", phone: a.contact.phone ?? "", whatsapp: a.contact.whatsapp ?? "", address: a.contact.address ?? "" },
    seed: hashString(`${prompt}|${a.name}`),
    animation: "none",
    colors: a.colors,
  });
}

const DEMOS = [
  { label: "Restaurant", name: "Chez Tantie Awa", prompt: "Maquis Chez Tantie Awa, restaurant de cuisine ivoirienne à Abidjan, attiéké poisson, réservation par WhatsApp. Couleurs : vert et orange." },
  { label: "Boutique", name: "Isa Shop", prompt: "Isa Shop, boutique en ligne de sacs à main et de bijoux à Dakar, livraison à domicile, paiement à la livraison." },
  { label: "École", name: "Collège Victor Hugo", prompt: "Collège Victor Hugo, école privée de la maternelle à la 3e à Lomé. Couleurs : bleu marine, doré et blanc cassé." },
];

const GALLERY: { sector: SectorId; title: string; variant: number }[] = [
  { sector: "restaurant", title: "Restaurant", variant: 0 },
  { sector: "immobilier", title: "Immobilier", variant: 1 },
  { sector: "ecommerce", title: "E-commerce", variant: 2 },
  { sector: "portfolio", title: "Portfolio", variant: 3 },
  { sector: "conseil", title: "Entreprise", variant: 4 },
  { sector: "formation", title: "Formation", variant: 5 },
  { sector: "saas", title: "SaaS", variant: 6 },
];

/**
 * Textes d'exemple pour les accroches que les modèles laissent [entre crochets]
 * (l'IA les rédige d'après la description). La galerie les signale comme exemples.
 */
const EXAMPLE_HERO: Partial<Record<SectorId, { title?: string; subtitle?: string }>> = {
  ecommerce: { title: "Sacs, bijoux et accessoires choisis avec soin", subtitle: "Commandez en quelques clics, payez à la livraison." },
  portfolio: { subtitle: "Photographe : portraits, mariages et images pour les marques." },
  saas: { title: "Vos factures envoyées et suivies, sans tableur", subtitle: "Pour les petites entreprises qui veulent être payées plus vite." },
};

/** Modèle de démonstration, avec des accroches d'exemple à la place des [crochets] du héros. */
function galleryDemo(sector: SectorId, variant: number): SiteConfig {
  const site = demoSite(sector, variant);
  const text = EXAMPLE_HERO[sector];
  if (!text) return site;
  const home = site.pages[0];
  const sections = home.sections.map((section) => {
    if (section.type !== "hero") return section;
    return {
      ...section,
      title: section.title.includes("[") && text.title ? text.title : section.title,
      subtitle: section.subtitle.includes("[") && text.subtitle ? text.subtitle : section.subtitle,
    };
  });
  return { ...site, pages: [{ ...home, sections }, ...site.pages.slice(1)] };
}

const FEATURES = [
  { icon: Wand2, title: "Génération par IA", text: "Votre description devient un site complet : modèle adapté à votre secteur, pages, couleurs et textes rédigés à partir de vos informations.", wide: true },
  { icon: MousePointerClick, title: "Édition visuelle", text: "Cliquez sur un texte ou une image de l'aperçu pour le changer. Annuler, rétablir, versions." },
  { icon: Bot, title: "Assistant", text: "« Mets les couleurs prune et doré » : l'assistant prépare la modification, vous la validez." },
  { icon: Palette, title: "Couleurs et polices", text: "Palettes et polices au choix, contraste contrôlé pour rester lisible." },
  { icon: Laptop, title: "Ordinateur, tablette, téléphone", text: "Chaque site s'adapte à l'écran. Vérifiez les trois formats dans l'atelier." },
  { icon: Search, title: "Référencement", text: "Titres, descriptions, plan du site, données structurées et aperçu de partage sur les réseaux." },
  { icon: Eye, title: "Prévisualisation", text: "Aperçu privé avant publication, et retour à une version précédente à tout moment." },
  { icon: Rocket, title: "Publication et domaine", text: "En ligne en un clic à une adresse gratuite, ou à votre nom de domaine sur les offres payantes." },
  { icon: ShoppingBag, title: "Boutique incluse", text: "Produits, commandes payées à la livraison, confirmation, livreurs, alertes sur téléphone, tableau de bord.", wide: true },
  { icon: Users, title: "Équipe", text: "Invitez vos collaborateurs : éditeurs ou lecteurs." },
];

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
  const heroSites = [galleryDemo("restaurant", 1), galleryDemo("ecommerce", 0), galleryDemo("formation", 2)];
  const gallerySites = GALLERY.map((g) => galleryDemo(g.sector, g.variant));
  const demoSites = DEMOS.map((d) => firstPreview(d.prompt, d.name));
  const previewFonts = googleFontsUrl([...heroSites, ...demoSites, ...gallerySites].flatMap((site) => [site.theme.fonts.heading, site.theme.fonts.body]));
  const demos = DEMOS.map((d, i) => {
    const site = demoSites[i];
    const sector = SECTORS_BY_ID[site.identity.sector];
    return {
      label: d.label,
      prompt: d.prompt,
      summary: `Modèle « ${sector.label} », ${site.pages.length} pages (${site.pages.map((p) => p.title.toLowerCase()).join(", ")}). Vient ensuite la rédaction des textes par l'IA, à partir de la description.`,
      node: (
        <ScaledFrame ratio={0.66} initialScale={0.5}>
          <Preview site={site} sections={4} />
        </ScaledFrame>
      ),
    };
  });
  const prices = planPrices();
  const words = "Décrivez votre idée.".split(" ");
  const accent = "L'IA crée votre site.".split(" ");

  return (
    <>
      <PreviewFonts href={previewFonts} />
      {/* ------------------------------------------------------------ 1. hero */}
      <section className="relative isolate overflow-hidden">
        <div aria-hidden="true" className="mesh -z-10">
          <span className="left-[8%] top-[6%] h-[420px] w-[420px] bg-aurora/60" />
          <span className="right-[6%] top-[18%] h-[360px] w-[360px] bg-halo/40 [animation-delay:-6s]" />
          <span className="bottom-[4%] left-[35%] h-[300px] w-[480px] bg-aurora-deep/70 [animation-delay:-12s]" />
        </div>
        <div aria-hidden="true" className="grid-fade absolute inset-0 -z-10" />
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-14 sm:pt-20 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:pb-28 lg:pt-24">
          <div className="flex flex-col gap-7">
            <p className="glass inline-flex w-fit items-center gap-2 rounded-full px-3.5 py-1.5 text-sm text-fg-muted">
              <span className="size-2 rounded-full bg-halo shadow-[0_0_12px_#22d3ee]" />
              Générateur de sites par IA · 20 secteurs · boutique incluse
            </p>
            <h1 className="font-grotesk text-[2.6rem] font-bold leading-[1.04] tracking-[-0.035em] sm:text-6xl lg:text-[3.4rem] xl:text-[4rem]">
              {words.map((w, i) => (
                <span key={i} className="word-in mr-[0.25em]" style={{ animationDelay: `${i * 90}ms` }}>
                  {w}
                </span>
              ))}
              <br />
              {accent.map((w, i) => (
                <span key={i} className="word-in text-gradient mr-[0.25em]" style={{ animationDelay: `${(words.length + i) * 90 + 120}ms` }}>
                  {w}
                </span>
              ))}
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-fg-muted sm:text-xl">Créez un site internet professionnel à partir d&apos;une simple description, sans écrire une ligne de code.</p>
            <HeroPrompt loggedIn={loggedIn} />
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-fg-muted">
              {["Premier aperçu dès le début de la génération", "Gratuit pour commencer, sans carte bancaire", "Modifiable en un clic"].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <Check aria-hidden="true" className="size-4 text-glow" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="hidden lg:block">
            <HeroShowcase
              previews={heroSites.map((site, i) => ({
                label: ["Restaurant", "Boutique", "École"][i],
                host: `${["restaurant", "boutique", "ecole"][i]}.exemple`,
                node: (
                  <ScaledFrame ratio={0.64} initialScale={0.43}>
                    <Preview site={site} />
                  </ScaledFrame>
                ),
              }))}
            />
          </div>
          <div className="float-slow overflow-hidden rounded-2xl border border-fg/15 shadow-2xl lg:hidden">
            <ScaledFrame ratio={0.7} initialScale={0.28}>
              <Preview site={heroSites[0]} />
            </ScaledFrame>
            <p className="bg-surface-2 px-3 py-2 text-center text-xs text-fg-muted">Aperçu réel d&apos;un modèle du générateur</p>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ 2. démonstration */}
      <section id="demo" className="relative scroll-mt-20 border-t border-fg/5 bg-surface-2/60 py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-5">
          <Reveal className="mb-12 max-w-2xl">
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-glow">Démonstration</p>
            <h2 className="font-grotesk text-4xl font-bold tracking-tight sm:text-5xl">D&apos;une phrase à un site, sous vos yeux.</h2>
            <p className="mt-4 text-lg text-fg-muted">
              Choisissez un exemple. L&apos;aperçu affiché est celui que le moteur produit réellement pour cette description, avant que l&apos;IA ne rédige les textes.
            </p>
          </Reveal>
          <Reveal>
            <DemoSwitcher demos={demos} />
          </Reveal>
        </div>
      </section>

      {/* ------------------------------------------------------------ 3. comment ça marche */}
      <section className="cv-auto py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-5">
          <Reveal className="mb-14 max-w-2xl">
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-glow">Comment ça marche</p>
            <h2 className="font-grotesk text-4xl font-bold tracking-tight sm:text-5xl">Trois étapes. Pas une de plus.</h2>
          </Reveal>
          <ol className="relative grid gap-6 md:grid-cols-3">
            <div aria-hidden="true" className="absolute left-0 right-0 top-7 hidden h-px bg-gradient-to-r from-transparent via-aurora/60 to-transparent md:block" />
            {[
              ["Décrivez votre projet", "Votre activité, votre ville, ce que vous voulez mettre en avant. Quelques phrases suffisent."],
              ["L'IA crée votre site", "Modèle adapté à votre secteur, pages, couleurs, textes rédigés à partir de vos informations."],
              ["Personnalisez et publiez", "Cliquez pour modifier, demandez à l'assistant, puis mettez en ligne en un clic."],
            ].map(([title, text], i) => (
              <Reveal as="li" key={title} delay={i * 120} className="relative flex flex-col gap-4">
                <span className="relative z-10 flex size-14 items-center justify-center rounded-2xl border border-fg/15 bg-surface font-grotesk text-xl font-bold shadow-[0_0_30px_-5px_rgba(124,58,237,0.7)]">
                  <span className="text-gradient">0{i + 1}</span>
                </span>
                <h3 className="text-xl font-semibold">{title}</h3>
                <p className="leading-relaxed text-fg-muted">{text}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ------------------------------------------------------------ 4. galerie */}
      <section className="cv-auto border-t border-fg/5 bg-surface-2/60 py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-5">
          <Reveal className="mb-12 flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-glow">Galerie</p>
              <h2 className="font-grotesk text-4xl font-bold tracking-tight sm:text-5xl">Un point de départ pour chaque métier.</h2>
              <p className="mt-4 text-lg text-fg-muted">Modèles de démonstration du générateur, avec des textes d&apos;exemple. Le vôtre est rédigé à partir de votre description.</p>
            </div>
            <Link href="/modeles" className="rounded-xl border border-fg/15 px-4 py-2.5 font-semibold transition hover:border-glow/60">
              Voir les 20 modèles
            </Link>
          </Reveal>
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {GALLERY.map((g, i) => (
              <Reveal as="li" key={g.sector} delay={(i % 4) * 80}>
                <Link href={`/modeles/${g.sector}`} className="group flex flex-col gap-3">
                  <div className="relative overflow-hidden rounded-2xl border border-fg/10 transition duration-500 group-hover:-translate-y-1 group-hover:border-glow/50 group-hover:shadow-[0_30px_60px_-30px_rgba(34,211,238,0.5)]">
                    <ScaledFrame ratio={0.8} initialScale={0.22}>
                      <Preview site={gallerySites[i]} sections={2} />
                    </ScaledFrame>
                    <span className="absolute left-3 top-3 rounded-full bg-surface/80 px-2.5 py-1 text-[11px] font-medium text-fg backdrop-blur">Modèle de démonstration</span>
                  </div>
                  <span className="flex items-center justify-between text-sm">
                    <span className="font-semibold">{g.title}</span>
                    <span className="text-fg-muted transition group-hover:text-glow">Voir le modèle →</span>
                  </span>
                </Link>
              </Reveal>
            ))}
            <Reveal as="li" delay={240}>
              <Link
                href="/modeles"
                className="glass group flex aspect-[1/0.8] flex-col justify-between rounded-2xl p-6 transition duration-500 hover:-translate-y-1 hover:border-aurora/60"
              >
                <span className="flex size-11 items-center justify-center rounded-xl bg-gradient-to-br from-aurora/40 to-glow/30 text-fg ring-1 ring-fg/10">
                  <Boxes aria-hidden="true" className="size-5" />
                </span>
                <span>
                  <span className="font-grotesk block text-2xl font-bold">20 secteurs</span>
                  <span className="mt-1 block text-sm text-fg-muted">Santé, beauté, BTP, hôtellerie, association… Voir tous les modèles →</span>
                </span>
              </Link>
            </Reveal>
          </ul>
        </div>
      </section>

      {/* ------------------------------------------------------------ 5. fonctionnalités */}
      <section id="fonctionnalites" className="cv-auto scroll-mt-20 py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-5">
          <Reveal className="mb-12 max-w-2xl">
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-glow">Fonctionnalités</p>
            <h2 className="font-grotesk text-4xl font-bold tracking-tight sm:text-5xl">Tout ce qu&apos;il faut pour être en ligne. Et vendre.</h2>
          </Reveal>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ icon: Icon, title, text, wide }, i) => (
              <Reveal as="li" key={title} delay={(i % 4) * 70} className={wide ? "sm:col-span-2" : ""}>
                <div className="glass group flex h-full gap-4 rounded-2xl p-5 transition duration-300 hover:-translate-y-0.5 hover:border-aurora/50 sm:block sm:p-6">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-aurora/30 to-glow/20 text-glow ring-1 ring-fg/10 transition group-hover:scale-110 sm:mb-5">
                    <Icon aria-hidden="true" className="size-5" />
                  </span>
                  <div>
                    <h3 className="mb-1.5 text-lg font-semibold sm:mb-2">{title}</h3>
                    <p className="text-[15px] leading-relaxed text-fg-muted">{text}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </ul>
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

      {/* ------------------------------------------------------------ 7. tarifs */}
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

      {/* ------------------------------------------------------------ 8. faq */}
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

      {/* ------------------------------------------------------------ 9. appel final */}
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
            <HeroPrompt loggedIn={loggedIn} id="prompt-final" compact />
          </div>
          <MagneticLink href="/modeles" className="text-sm font-semibold text-fg-muted underline underline-offset-4 hover:text-fg">
            Ou parcourez d&apos;abord les modèles
          </MagneticLink>
        </Reveal>
      </section>
    </>
  );
}
