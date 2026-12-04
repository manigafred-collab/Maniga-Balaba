"use client";

import { Check, Loader2 } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

export type BuildStep = number | "done";

/**
 * Fenêtre de navigateur où un site se construit sous les yeux du visiteur :
 * 0 = analyse (squelette), 1 = en-tête, puis une section de plus à chaque étape,
 * « done » = premier aperçu complet. La « caméra » suit la section en cours,
 * puis revient en haut. Le rendu est celui du vrai moteur, réduit à l'échelle.
 */
export function BuildFrame({
  children,
  labels,
  step,
  host,
  ratio = 0.66,
  initialScale = 0.42,
  overlay,
  className = "",
  bare = false,
  width = 1280,
}: {
  children: ReactNode;
  labels: string[];
  step: BuildStep;
  host: string;
  ratio?: number;
  initialScale?: number;
  overlay?: ReactNode;
  className?: string;
  /** Sans barre de navigateur (aperçu intégré à une autre fenêtre). */
  bare?: boolean;
  /** Largeur de rendu du site : 1280 (ordinateur) ou 390 (téléphone). */
  width?: number;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(initialScale);
  const [ready, setReady] = useState(false);
  const [cam, setCam] = useState(0);
  const [scan, setScan] = useState<{ top: number; height: number; key: string } | null>(null);
  const done = step === "done";
  const total = labels.length + 1;
  const progress = done ? 100 : Math.round(((step as number) / total) * 100);
  const current = done ? "Premier aperçu" : step === 0 ? "Lecture de la description" : step === 1 ? "En-tête et navigation" : labels[(step as number) - 2] ?? "";

  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / width);
    update();
    // Pas d'animation pour la première mise à l'échelle.
    const raf = requestAnimationFrame(() => setReady(true));
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [width]);

  useEffect(() => {
    const st = stage.current;
    const vp = viewport.current;
    if (!st || !vp) return;
    const viewH = vp.clientHeight / scale;
    const maxCam = Math.max(0, st.offsetHeight - viewH);
    if (step === "done") {
      setScan(null);
      const t = window.setTimeout(() => setCam(0), 600);
      return () => window.clearTimeout(t);
    }
    if (step === 0) {
      setCam(0);
      setScan(null);
      return;
    }
    const el = step === 1 ? st.querySelector<HTMLElement>("header") : st.querySelector<HTMLElement>(`main > div:nth-child(${step - 1})`);
    if (!el) return;
    const top = step === 1 ? 0 : el.offsetTop;
    setCam(Math.min(maxCam, Math.max(0, top - viewH * 0.22)));
    setScan({ top, height: el.offsetHeight, key: `${step}-${top}` });
  }, [step, scale, children]);

  return (
    <div className={`overflow-hidden bg-white ${bare ? "rounded-xl border border-fg/10" : "rounded-2xl border border-fg/10 shadow-[0_40px_90px_-40px_rgba(11,16,32,0.45)]"} ${className}`}>
      <div className={`items-center gap-2 border-b border-fg/10 bg-surface-2 px-3 py-2 ${bare ? "hidden" : "flex"}`}>
        <span className="size-2.5 rounded-full bg-[#ff5f57]" />
        <span className="size-2.5 rounded-full bg-[#febc2e]" />
        <span className="size-2.5 rounded-full bg-[#28c840]" />
        <span className="ml-2 min-w-0 truncate rounded-md bg-fg/5 px-2 py-0.5 text-[11px] text-fg-muted">{host}</span>
        <span className="ml-auto flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-fg-muted" aria-hidden="true">
          {done ? <Check className="size-3.5 text-glow" /> : <Loader2 className="size-3.5 animate-spin text-aurora" />}
          <span className="hidden sm:inline">{done ? current : `Construction · ${current}`}</span>
        </span>
      </div>
      <div className="h-0.5 bg-fg/5">
        <div className="h-full bg-gradient-to-r from-aurora to-glow transition-[width,opacity] duration-700" style={{ width: `${progress}%`, opacity: done ? 0 : 1 }} />
      </div>
      <div className="relative">
        <div ref={viewport} aria-hidden="true" inert className="relative w-full overflow-hidden" style={{ aspectRatio: `1 / ${ratio}` }}>
          <div className="build-skeleton absolute inset-0 z-10 flex flex-col gap-[6%] p-[5%]" data-on={step === 0 ? "true" : "false"}>
            <div className="flex items-center justify-between">
              <span className="h-[5%] min-h-2 w-1/5 rounded bg-fg/10" />
              <span className="h-[5%] min-h-2 w-2/5 rounded bg-fg/5" />
            </div>
            <div className="grid flex-1 grid-cols-2 gap-[6%]">
              <div className="flex flex-col justify-center gap-3">
                <span className="h-4 w-11/12 rounded bg-fg/10" />
                <span className="h-4 w-3/4 rounded bg-fg/10" />
                <span className="h-2 w-2/3 rounded bg-fg/5" />
                <span className="mt-2 h-5 w-1/3 rounded-md bg-aurora/20" />
              </div>
              <span className="rounded-xl bg-fg/5" />
            </div>
          </div>
          <div
            className="absolute left-0 top-0 origin-top-left"
            style={{ width, transform: `scale(${scale}) translate3d(0, ${-cam}px, 0)`, transition: ready ? "transform 1s cubic-bezier(0.2, 0.8, 0.2, 1)" : "none" }}
          >
            <div ref={stage} className="build-stage relative" data-step={String(step)}>
              {children}
              {scan && (
                <div key={scan.key} className="build-scan pointer-events-none absolute inset-x-0 z-50" style={{ top: scan.top, height: scan.height, ["--scan-h" as string]: `${scan.height}px` }}>
                  <span />
                </div>
              )}
            </div>
          </div>
        </div>
        {overlay && (
          <div className="absolute inset-x-0 bottom-0 z-20 flex justify-end p-3 transition duration-500" style={{ opacity: done ? 1 : 0, visibility: done ? "visible" : "hidden", transform: done ? "none" : "translateY(8px)" }}>
            {overlay}
          </div>
        )}
      </div>
    </div>
  );
}
