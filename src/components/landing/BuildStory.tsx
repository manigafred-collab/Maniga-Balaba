"use client";

import { Check, ChevronRight, Loader2, Monitor, Smartphone } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { BuildFrame, type BuildStep } from "./BuildFrame";

const STAGES = ["1. Décrire", "2. Générer", "3. Personnaliser", "Publier"];

/**
 * Récit au défilement : à chaque étape lue, le site de la fenêtre avance d'un
 * cran (et recule si l'on remonte). Sans JavaScript, le site est affiché complet.
 */
export function BuildStory({ children, labels, host, prompt, model }: { children: ReactNode; labels: string[]; host: string; prompt: string; model: string }) {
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
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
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
  // Étape du bandeau : décrire (0), générer (1-2), personnaliser (3), publier (4).
  const stage = active === null ? 3 : active === 0 ? 0 : active <= 2 ? 1 : active === 3 ? 2 : 3;
  const shown = frame === "done" ? labels.length : Math.max(0, frame - 1);
  const building = frame === "done" || frame < 2 ? -1 : frame - 2;
  const phone = device === "mobile";

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-12">
      <div className="sticky top-[68px] z-10 -mx-5 min-w-0 bg-surface/90 px-5 pb-3 pt-2 backdrop-blur lg:order-2 lg:top-24 lg:mx-0 lg:self-start lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
        {/* Illustration de l'atelier : le site au centre est le vrai rendu du moteur. */}
        <div className="overflow-hidden rounded-[22px] border border-fg/10 bg-white shadow-[0_50px_100px_-40px_rgba(11,16,32,0.45)]">
          <div className="flex flex-wrap items-center justify-center gap-0.5 border-b border-fg/10 bg-surface/70 px-2 py-2.5 sm:gap-2" aria-label="Étapes de la création" role="list">
            {STAGES.map((label, i) => (
              <Fragment key={label}>
                {i > 0 && <ChevronRight aria-hidden="true" className="size-3 shrink-0 text-fg-muted/60 sm:size-3.5" />}
                <span
                  role="listitem"
                  aria-current={i === stage ? "step" : undefined}
                  className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-1.5 py-1 text-[10px] font-semibold transition-colors duration-500 sm:px-3 sm:text-xs ${
                    i === stage ? "border-aurora/40 bg-aurora/10 text-aurora" : i < stage ? "border-fg/10 bg-white text-fg" : "border-fg/10 bg-white text-fg-muted"
                  }`}
                >
                  {i < stage && <Check aria-hidden="true" className="size-3 text-glow" />}
                  <span className="sm:hidden">{label.replace(/^\d\. /, "")}</span>
                  <span className="hidden sm:inline">{label}</span>
                </span>
              </Fragment>
            ))}
          </div>
          <div className="grid lg:grid-cols-[200px_minmax(0,1fr)]">
            <aside aria-hidden="true" className="hidden flex-col gap-2 border-r border-fg/10 bg-surface/40 p-3 lg:flex">
              <div className="mb-1 flex gap-4 border-b border-fg/10 text-xs font-semibold">
                <span className="-mb-px border-b-2 border-aurora pb-2 text-aurora">Sections</span>
                <span className="pb-2 text-fg-muted">Style</span>
              </div>
              {labels.map((label, i) => {
                const state = i === building ? "current" : i < shown ? "done" : "pending";
                return (
                  <div
                    key={label}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-[11px] font-semibold transition-all duration-500 ${
                      state === "current" ? "border-aurora/40 bg-aurora/10 text-aurora" : state === "done" ? "border-fg/10 bg-white text-fg" : "border-dashed border-fg/15 bg-transparent text-fg-muted/70"
                    }`}
                  >
                    <span className="truncate">
                      {i + 1}. {label}
                    </span>
                    {state === "current" ? <Loader2 className="size-3 shrink-0 animate-spin" /> : state === "done" ? <Check className="size-3 shrink-0 text-glow" /> : null}
                  </div>
                );
              })}
              <div className="mt-2 rounded-lg border border-fg/10 bg-white p-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">Description</p>
                <p className="mt-1 line-clamp-5 text-[11px] leading-snug text-fg">{prompt}</p>
              </div>
            </aside>
            <div className="flex min-w-0 flex-col gap-2 bg-surface-2/50 p-2 sm:p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate rounded-lg border border-fg/10 bg-white px-2.5 py-1 text-[11px] font-semibold text-fg">Modèle · {model}</span>
                <div className="flex shrink-0 rounded-lg border border-fg/10 bg-white p-0.5 text-[11px] font-semibold" role="group" aria-label="Format de l'aperçu">
                  {(
                    [
                      ["desktop", "Ordinateur", Monitor],
                      ["mobile", "Téléphone", Smartphone],
                    ] as const
                  ).map(([id, label, Icon]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={device === id}
                      onClick={() => setDevice(id)}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 transition ${device === id ? "bg-fg text-surface" : "text-fg-muted hover:text-fg"}`}
                    >
                      <Icon aria-hidden="true" className="size-3.5" />
                      <span className="hidden sm:inline">{label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className={phone ? "mx-auto w-[46%] min-w-[150px]" : "w-full"}>
                <BuildFrame
                  bare
                  labels={labels}
                  step={frame}
                  host={host}
                  width={phone ? 390 : 1280}
                  ratio={phone ? 1.75 : 0.62}
                  initialScale={0.45}
                  overlay={active === steps.length - 1 ? <span className="rounded-full bg-fg px-3 py-1.5 text-xs font-semibold text-surface shadow-lg">Prêt à publier</span> : undefined}
                >
                  {children}
                </BuildFrame>
              </div>
            </div>
          </div>
        </div>
        <p className="mt-2 hidden text-xs text-fg-muted lg:block">Illustration de l&apos;atelier. Le site affiché est le premier aperçu réellement calculé par le moteur pour cette description, avant la rédaction par l&apos;IA.</p>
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
