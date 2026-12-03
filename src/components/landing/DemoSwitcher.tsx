"use client";

import { Check, Loader2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

const STEPS = ["Lecture de la description", "Choix du modèle et des couleurs", "Pages et sections", "Premier aperçu"];

/**
 * Démonstration : la description s'écrit, les étapes du moteur défilent, puis
 * le premier aperçu réellement produit par le moteur pour cette description apparaît.
 */
export function DemoSwitcher({ demos }: { demos: { label: string; prompt: string; summary: string; node: ReactNode }[] }) {
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState(demos[0].prompt.length);
  const [step, setStep] = useState(STEPS.length);
  const demo = demos[index];

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTyped(demo.prompt.length);
      setStep(STEPS.length);
      return;
    }
    setTyped(0);
    setStep(-1);
    let i = 0;
    const typing = setInterval(() => {
      i += 2;
      setTyped(Math.min(i, demo.prompt.length));
      if (i >= demo.prompt.length) {
        clearInterval(typing);
        let s = 0;
        const steps = setInterval(() => {
          setStep(s);
          s++;
          if (s > STEPS.length) clearInterval(steps);
        }, 380);
      }
    }, 22);
    return () => clearInterval(typing);
  }, [index, demo.prompt]);

  const done = step >= STEPS.length;
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center">
      <div className="flex flex-col gap-5">
        <div role="tablist" aria-label="Exemples de démonstration" className="flex flex-wrap gap-2">
          {demos.map((d, i) => (
            <button
              key={d.label}
              role="tab"
              type="button"
              aria-selected={i === index}
              onClick={() => setIndex(i)}
              className={`rounded-full border px-4 py-2 text-sm font-medium transition ${i === index ? "border-glow/60 bg-glow/10 text-frost" : "border-white/10 text-mist hover:text-frost"}`}
            >
              {d.label}
            </button>
          ))}
        </div>
        <div className="glass rounded-2xl p-5">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-glow">Description saisie</p>
          <p className={`min-h-[4.5rem] text-lg leading-relaxed text-frost ${typed < demo.prompt.length ? "caret" : ""}`}>{demo.prompt.slice(0, typed)}</p>
        </div>
        <ol className="flex flex-col gap-2.5" aria-live="polite">
          {STEPS.map((label, i) => (
            <li key={label} className={`flex items-center gap-3 text-sm transition-opacity duration-300 ${i <= step || done ? "opacity-100" : "opacity-35"}`}>
              <span className={`flex size-6 items-center justify-center rounded-full ${i < step || done ? "bg-glow/20 text-glow" : "bg-white/10 text-mist"}`}>
                {i < step || done ? <Check className="size-3.5" aria-hidden="true" /> : i === step ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <span className="size-1.5 rounded-full bg-mist" />}
              </span>
              <span className={i <= step || done ? "text-frost" : "text-mist"}>{label}</span>
            </li>
          ))}
        </ol>
        <p className="text-sm text-mist">{demo.summary}</p>
      </div>
      <div className="relative">
        <div aria-hidden="true" className="absolute -inset-6 rounded-[2rem] bg-[radial-gradient(circle_at_70%_30%,rgba(34,211,238,0.25),transparent_60%)] blur-2xl" />
        <div className={`relative overflow-hidden rounded-2xl border border-white/15 bg-night-2 shadow-2xl transition-all duration-700 ${done ? "translate-y-0 opacity-100" : "translate-y-3 opacity-40 blur-[2px]"}`}>
          <div className="flex items-center gap-2 border-b border-white/10 bg-white/5 px-3 py-2">
            <span className="size-2.5 rounded-full bg-white/20" />
            <span className="size-2.5 rounded-full bg-white/20" />
            <span className="size-2.5 rounded-full bg-white/20" />
            <span className="ml-2 text-[11px] text-mist">Premier aperçu · démonstration</span>
          </div>
          {demos.map((d, i) => (
            <div key={d.label} hidden={i !== index}>
              {d.node}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
