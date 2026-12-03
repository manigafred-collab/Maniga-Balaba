"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Pile de navigateurs en perspective qui montre de vrais modèles du générateur.
 * Inclinaison au mouvement de la souris (ordinateur uniquement), rotation
 * automatique de l'aperçu ; tout s'arrête si l'utilisateur préfère moins d'animations.
 */
export function HeroShowcase({ previews }: { previews: { label: string; host: string; node: ReactNode }[] }) {
  const [active, setActive] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced.current) return;
    const timer = setInterval(() => setActive((i) => (i + 1) % previews.length), 4200);
    return () => clearInterval(timer);
  }, [previews.length]);

  useEffect(() => {
    const el = stage.current;
    if (!el || reduced.current || !window.matchMedia("(pointer: fine)").matches) return;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const x = e.clientX / window.innerWidth - 0.5;
        const y = e.clientY / window.innerHeight - 0.5;
        el.style.transform = `rotateY(${-14 + x * 10}deg) rotateX(${8 - y * 8}deg)`;
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="relative mx-auto w-full max-w-[560px] [perspective:1600px]">
      <div aria-hidden="true" className="absolute -inset-10 rounded-full bg-[radial-gradient(circle_at_50%_40%,rgba(124,58,237,0.45),transparent_60%)] blur-2xl" />
      <div ref={stage} className="relative transition-transform duration-300 ease-out [transform-style:preserve-3d] [transform:rotateY(-14deg)_rotateX(8deg)]">
        {previews.map((p, i) => {
          const offset = (i - active + previews.length) % previews.length;
          return (
            <figure
              key={p.label}
              aria-hidden={offset !== 0}
              className="absolute inset-x-0 top-0 overflow-hidden rounded-2xl border border-white/15 bg-night-2 shadow-[0_40px_100px_-30px_rgba(0,0,0,0.9)] transition-all duration-700 ease-out first:relative"
              style={{
                transform: `translate3d(${offset * 26}px, ${offset * -22}px, ${offset * -90}px)`,
                opacity: offset === 0 ? 1 : offset === 1 ? 0.55 : 0.25,
                zIndex: previews.length - offset,
              }}
            >
              <div className="flex items-center gap-2 border-b border-white/10 bg-white/5 px-3 py-2">
                <span className="size-2.5 rounded-full bg-[#ff5f57]" />
                <span className="size-2.5 rounded-full bg-[#febc2e]" />
                <span className="size-2.5 rounded-full bg-[#28c840]" />
                <span className="ml-2 truncate rounded-md bg-white/5 px-2 py-0.5 text-[11px] text-mist">{p.host}</span>
              </div>
              {p.node}
            </figure>
          );
        })}
      </div>
      <figcaption className="relative mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-mist">
        <span>Aperçus réels de modèles du générateur :</span>
        {previews.map((p, i) => (
          <button
            key={p.label}
            type="button"
            onClick={() => setActive(i)}
            aria-pressed={i === active}
            className={`rounded-full px-2.5 py-1 transition ${i === active ? "bg-white/15 text-frost" : "hover:text-frost"}`}
          >
            {p.label}
          </button>
        ))}
      </figcaption>
    </div>
  );
}
