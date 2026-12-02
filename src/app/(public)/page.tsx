import { LayoutTemplate, MessageSquareText, MousePointerClick, Rocket, ShieldCheck, Timer } from "lucide-react";
import Link from "next/link";
import { PromptStarter } from "@/components/marketing/PromptStarter";
import { TemplateThumb } from "@/components/marketing/TemplateThumb";
import { demoSite } from "@/templates";

const STEPS = [
  { icon: MessageSquareText, title: "Décrivez votre activité", text: "Quelques phrases suffisent : votre métier, votre ville, ce que vous voulez mettre en avant." },
  { icon: LayoutTemplate, title: "L'IA prépare le site", text: "Un modèle adapté à votre secteur, vos couleurs, vos pages et des textes rédigés à partir de vos informations." },
  { icon: MousePointerClick, title: "Ajustez sans coder", text: "Cliquez sur un texte pour le changer, ou demandez à l'assistant : « passe le fond en bleu nuit »." },
  { icon: Rocket, title: "Publiez", text: "Une adresse gratuite en un clic, ou votre propre nom de domaine." },
];

export default function HomePage() {
  const showcase = [demoSite("restaurant", 1), demoSite("avocat", 0), demoSite("beaute", 2)];
  return (
    <>
      <section className="relative overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-indigo/10 blur-3xl" />
        <div className="relative mx-auto flex max-w-6xl flex-col items-center gap-8 px-5 pb-16 pt-20 text-center sm:pt-28">
          <p className="rounded-full border border-line bg-white px-3.5 py-1.5 text-sm font-medium text-muted">20 secteurs d&apos;activité · sans code · français et anglais</p>
          <h1 className="max-w-4xl font-display text-5xl font-semibold leading-[1.04] tracking-tight sm:text-7xl">
            Décrivez votre activité. Votre site est prêt à relire.
          </h1>
          <p className="max-w-2xl text-lg leading-relaxed text-muted">
            L&apos;IA choisit la mise en page, rédige les textes à partir de vos informations et prépare les pages utiles. Vous ajustez par un clic ou en
            discutant, puis vous publiez.
          </p>
          <PromptStarter />
          <p className="flex items-center gap-2 text-sm text-muted">
            <Timer aria-hidden="true" className="size-4" />
            Objectif : un premier aperçu en moins de deux minutes. Les temps réels sont mesurés et suivis.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-20">
        <ul className="grid gap-5 md:grid-cols-3">
          {showcase.map((site) => (
            <li key={site.identity.sector} className="flex flex-col gap-3">
              <TemplateThumb site={site} />
              <p className="text-sm text-muted">
                Modèle <span className="font-semibold text-ink">{site.identity.tagline.replace(/ à Abidjan$/, "")}</span>
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-center">
          <Link href="/modeles" className="font-semibold text-indigo underline underline-offset-4">
            Voir les 20 modèles
          </Link>
        </p>
      </section>

      <section className="border-y border-line bg-white">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="font-display text-4xl font-semibold tracking-tight">Comment ça marche</h2>
          <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="flex flex-col gap-3">
                <span className="flex size-11 items-center justify-center rounded-xl bg-indigo-soft text-indigo">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <h3 className="text-lg font-semibold">
                  {i + 1}. {title}
                </h3>
                <p className="leading-relaxed text-muted">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-20 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <h2 className="font-display text-4xl font-semibold tracking-tight">Des textes honnêtes, pas du remplissage</h2>
          <p className="text-lg leading-relaxed text-muted">
            L&apos;IA n&apos;invente ni avis clients, ni chiffres, ni récompenses. Ce qu&apos;elle ne sait pas reste entre [crochets] pour que vous le complétiez.
          </p>
        </div>
        <div className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-6">
          <ShieldCheck aria-hidden="true" className="size-6 text-indigo" />
          <p className="leading-relaxed text-muted">
            Le site est décrit par des données vérifiées, puis assemblé à partir de composants validés. Aucun code produit par l&apos;IA n&apos;est exécuté sur la
            plateforme ni sur votre site.
          </p>
        </div>
      </section>
    </>
  );
}
