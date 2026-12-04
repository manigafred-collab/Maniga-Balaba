"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { BuildFrame, type BuildStep } from "./BuildFrame";

/**
 * Récit au défilement : à chaque étape lue, le site de la fenêtre avance d'un
 * cran (et recule si l'on remonte). Sans JavaScript, le site est affiché complet.
 */
export function BuildStory({ children, labels, host, prompt }: { children: ReactNode; labels: string[]; host: string; prompt: string }) {
  // Les trois étapes du parcours ; la deuxième est détaillée en sous-étapes.
  const steps: { num?: string; title: string; text: ReactNode; frame: BuildStep }[] = [
    {
      num: "01",
      title: "Décrivez votre projet",
      text: (
        <>
          <span className="mb-3 block rounded-2xl rounded-tl-sm border border-fg/10 bg-white px-4 py-3 text-base text-fg shadow-sm">{prompt}</span>
          Une phrase suffit : ce que vous faites, où, et ce que vous voulez mettre en avant.
        </>
      ),
      frame: 0,
    },
    {
      num: "02",
      title: "L'IA crée votre site",
      text: "Le moteur repère votre secteur, votre ville et les couleurs demandées, puis part du modèle conçu pour votre métier.",
      frame: 2,
    },
    {
      title: "Les pages et les sections se mettent en place",
      text: "Accueil et pages utiles à votre secteur, sections dans le bon ordre : la structure est prête.",
      frame: labels.length + 1,
    },
    {
      title: "Les textes sont rédigés",
      text: "L'IA réécrit chaque page à partir de vos informations. Ce qu'elle ne sait pas reste [entre crochets] : ni avis, ni prix, ni chiffres inventés.",
      frame: "done",
    },
    {
      num: "03",
      title: "Personnalisez et publiez",
      text: "Cliquez sur un texte ou une image pour le changer, demandez une retouche à l'assistant, puis mettez en ligne en un clic.",
      frame: "done",
    },
  ];
  const [active, setActive] = useState<number | null>(null);
  const items = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    setActive(0);
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.index));
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    for (const el of items.current) if (el) io.observe(el);
    return () => io.disconnect();
  }, []);

  const frame: BuildStep = active === null ? "done" : steps[active].frame;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
      <div className="sticky top-[68px] z-10 -mx-5 bg-surface/90 px-5 pb-3 pt-2 backdrop-blur lg:order-2 lg:top-28 lg:mx-0 lg:self-start lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
        <BuildFrame
          labels={labels}
          step={frame}
          host={host}
          ratio={0.62}
          initialScale={0.5}
          overlay={active === steps.length - 1 ? <span className="rounded-full bg-fg px-3 py-1.5 text-xs font-semibold text-surface shadow-lg">Prêt à publier</span> : undefined}
        >
          {children}
        </BuildFrame>
        <p className="mt-2 hidden text-xs text-fg-muted lg:block">Premier aperçu réellement calculé par le moteur pour cette description, avant la rédaction par l&apos;IA.</p>
      </div>
      <ol className="lg:order-1">
        {steps.map((s, i) => (
          <li
            key={s.title}
            ref={(el) => {
              items.current[i] = el;
            }}
            data-index={i}
            className={`flex flex-col justify-center gap-3 py-6 transition-opacity duration-500 ${s.num ? "min-h-[46vh] lg:min-h-[68vh]" : "min-h-[38vh] border-l-2 border-aurora/30 pl-5 lg:min-h-[56vh]"}`}
            style={{ opacity: active === null || active === i ? 1 : 0.35 }}
          >
            {s.num && <span className="font-grotesk text-sm font-bold text-glow">{s.num}</span>}
            {s.num ? (
              <h3 className="font-grotesk text-2xl font-bold tracking-tight sm:text-3xl">{s.title}</h3>
            ) : (
              <h4 className="font-grotesk text-xl font-bold tracking-tight sm:text-2xl">{s.title}</h4>
            )}
            <p className="max-w-md text-lg leading-relaxed text-fg-muted">{s.text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
