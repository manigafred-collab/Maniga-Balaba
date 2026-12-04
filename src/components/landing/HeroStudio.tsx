"use client";

import { ArrowRight, Check, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { BuildFrame, type BuildStep } from "./BuildFrame";
import { HERO_EXAMPLES, HERO_SUGGESTIONS, type PreviewSummary } from "./examples";
import { MIN_PROMPT, PROMPT_ERROR, promptTarget } from "./HeroPrompt";
import { addPreviewFonts } from "./PreviewFonts";

// Le moteur (analyse + modèles + rendu) n'est chargé qu'après l'affichage de la
// page, ou dès que le visiteur s'intéresse au champ : jamais dans le premier rendu.
type Engine = typeof import("./preview-model");
let enginePromise: Promise<Engine> | null = null;
const loadEngine = () => (enginePromise ??= import("./preview-model"));

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Héros interactif : le visiteur écrit sa description et voit, à côté, le premier
 * aperçu que le moteur calcule à partir du texte se construire section par
 * section. Tant qu'il n'a pas commencé, des exemples s'écrivent et se construisent
 * tout seuls (jamais avec « mouvements réduits » ni sur appareil modeste).
 */
export function HeroStudio({ loggedIn, intro, initial, children }: { loggedIn: boolean; intro: ReactNode; initial: PreviewSummary; children: ReactNode }) {
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [ghost, setGhost] = useState(HERO_EXAMPLES[0]);
  const [summary, setSummary] = useState(initial);
  const [node, setNode] = useState<ReactNode>(null);
  const [step, setStep] = useState<BuildStep>("done");
  const [live, setLive] = useState(false);
  const [chipsKey, setChipsKey] = useState(0);
  const run = useRef(0);
  const target = useRef(initial.signature);
  const auto = useRef(true);
  const visible = useRef(true);
  const reduced = useRef(false);

  /** Construit l'aperçu d'un texte. Renvoie false si une autre construction l'a remplacée. */
  const build = useCallback(async (prompt: string, fast: boolean) => {
    const id = ++run.current;
    const alive = () => run.current === id;
    const engine = await loadEngine();
    if (!alive()) return false;
    const { site, summary: next } = engine.previewModel(prompt);
    target.current = next.signature;
    addPreviewFonts(next.fontsHref);
    const swap = () => {
      setSummary(next);
      setNode(<engine.PreviewSite site={site} />);
      setChipsKey((k) => k + 1);
    };
    if (reduced.current) {
      swap();
      setStep("done");
      return true;
    }
    setStep(0);
    await wait(fast ? 350 : 500);
    if (!alive()) return false;
    swap();
    await wait(fast ? 700 : 1300);
    if (!alive()) return false;
    for (let s = 1; s <= next.labels.length + 1; s++) {
      setStep(s);
      await wait(fast ? 480 : s === 1 ? 600 : 950);
      if (!alive()) return false;
    }
    setStep("done");
    return true;
  }, []);

  const stopAuto = useCallback(() => {
    if (!auto.current) return;
    auto.current = false;
    run.current++;
    setGhost("");
    setStep("done");
  }, []);

  // Démonstration automatique : un exemple s'écrit, puis se construit.
  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
    const modest = Boolean(nav.connection?.saveData) || (nav.deviceMemory ?? 8) <= 2 || (nav.hardwareConcurrency ?? 8) <= 2;
    const io = new IntersectionObserver(([entry]) => (visible.current = entry.isIntersecting), { threshold: 0.15 });
    if (root.current) io.observe(root.current);
    if (reduced.current || modest) {
      auto.current = false;
      setGhost("");
      return () => io.disconnect();
    }
    let cancelled = false;
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    if (idle) idle(() => void loadEngine(), { timeout: 2000 });
    else setTimeout(() => void loadEngine(), 1200);
    (async () => {
      await wait(2600);
      let i = 1;
      while (!cancelled && auto.current) {
        if (!visible.current || document.hidden) {
          await wait(700);
          continue;
        }
        const example = HERO_EXAMPLES[i % HERO_EXAMPLES.length];
        for (let c = 0; c < example.length; c += 2) {
          if (cancelled || !auto.current) return;
          setGhost(example.slice(0, c));
          await wait(16);
        }
        setGhost(example);
        if (!(await build(example, false)) || cancelled || !auto.current) return;
        await wait(4200);
        i++;
      }
    })();
    return () => {
      cancelled = true;
      io.disconnect();
    };
  }, [build]);

  // Aperçu en direct : on reconstruit quand ce que le moteur comprend change.
  useEffect(() => {
    const value = text.trim();
    if (value.length < 12) return;
    const timer = setTimeout(async () => {
      const engine = await loadEngine();
      const { summary: next } = engine.previewModel(value);
      if (live && next.signature === target.current) return;
      setLive(true);
      void build(value, true);
    }, 650);
    return () => clearTimeout(timer);
  }, [text, live, build]);

  function submit(event?: React.FormEvent) {
    event?.preventDefault();
    if (text.trim().length < MIN_PROMPT) {
      stopAuto();
      setError(PROMPT_ERROR);
      area.current?.focus();
      return;
    }
    router.push(promptTarget(text, loggedIn));
  }

  const showGhost = !text && !focused && ghost.length > 0;
  const canSubmit = text.trim().length >= MIN_PROMPT;

  return (
    <div ref={root} className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-14">
      <div className="flex flex-col gap-7">
        {intro}
        <form onSubmit={submit} noValidate className="flex flex-col gap-3">
          <label htmlFor="prompt" className="text-sm font-semibold text-fg">
            Décrivez votre site <span className="font-normal text-fg-muted">· une phrase suffit</span>
          </label>
          <div className="glass group relative rounded-2xl p-2 shadow-[0_30px_80px_-30px_rgba(124,58,237,0.55)] transition-shadow focus-within:shadow-[0_30px_90px_-25px_rgba(34,211,238,0.5)]">
            <div aria-hidden="true" className="pointer-events-none absolute -inset-px rounded-2xl bg-gradient-to-r from-aurora/50 via-glow/40 to-aurora/50 opacity-40 blur-sm transition-opacity group-focus-within:opacity-80" />
            <div className="relative flex flex-col rounded-xl bg-surface/80">
              <div className="relative">
                <textarea
                  ref={area}
                  id="prompt"
                  rows={4}
                  value={text}
                  maxLength={1500}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? "prompt-error" : "prompt-aide"}
                  onFocus={() => {
                    setFocused(true);
                    stopAuto();
                    void loadEngine();
                  }}
                  onBlur={() => setFocused(false)}
                  onChange={(e) => {
                    setText(e.target.value);
                    stopAuto();
                    if (error) setError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit(e);
                  }}
                  placeholder={showGhost ? "" : "Crée un site pour mon restaurant à Abidjan, réservation par WhatsApp…"}
                  className="block min-h-40 w-full resize-none bg-transparent px-4 pb-2 pt-3.5 text-[17px] leading-relaxed text-fg placeholder:text-fg-muted/80 focus:outline-none sm:min-h-28"
                />
                {showGhost && (
                  <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden px-4 pb-2 pt-3.5 text-[17px] leading-relaxed text-fg-muted">
                    <span className="ghost-caret">{ghost}</span>
                  </div>
                )}
              </div>
              <div className="flex flex-col gap-2 border-t border-fg/5 p-2 sm:flex-row sm:items-center sm:justify-between">
                <span id="prompt-aide" className="flex items-center gap-1.5 px-2 text-xs text-fg-muted">
                  <Sparkles aria-hidden="true" className="size-3.5 shrink-0 text-aurora" />
                  L&apos;aperçu se construit pendant que vous écrivez.
                </span>
                <button
                  type="submit"
                  className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-aurora to-[#5b21b6] px-6 font-semibold text-white shadow-[0_10px_30px_-10px_rgba(124,58,237,0.9)] transition hover:brightness-110 active:scale-[0.98]"
                >
                  Générer mon site
                  <ArrowRight aria-hidden="true" className="size-4" />
                </button>
              </div>
            </div>
          </div>
          {error && (
            <p id="prompt-error" role="alert" className="text-sm text-alert">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Exemples de descriptions">
            <span className="text-[13px] text-fg-muted">Essayez :</span>
            {HERO_SUGGESTIONS.map((s) => (
              <button
                key={s.label}
                type="button"
                title={s.text}
                onClick={() => {
                  stopAuto();
                  setText(s.text);
                  setError(null);
                  setLive(true);
                  void build(s.text, true);
                  area.current?.focus();
                }}
                className="rounded-full border border-fg/10 bg-white/60 px-3 py-1.5 text-[13px] text-fg-muted transition hover:border-aurora/40 hover:text-fg"
              >
                {s.label}
              </button>
            ))}
          </div>
          <ul className="mt-1 flex flex-wrap gap-x-5 gap-y-2 text-sm text-fg-muted">
            {["Gratuit pour commencer, sans carte bancaire", "Aucune ligne de code", "Vous relisez tout avant de publier"].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <Check aria-hidden="true" className="size-4 text-glow" />
                {t}
              </li>
            ))}
          </ul>
        </form>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <BuildFrame
          labels={summary.labels}
          step={step}
          host={summary.host}
          ratio={0.68}
          initialScale={0.46}
          overlay={
            live && canSubmit ? (
              <button type="button" onClick={() => submit()} className="inline-flex items-center gap-2 rounded-full bg-fg px-4 py-2 text-sm font-semibold text-surface shadow-lg transition hover:bg-fg/90">
                Générer ce site
                <ArrowRight aria-hidden="true" className="size-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  stopAuto();
                  area.current?.focus();
                }}
                className="inline-flex items-center gap-2 rounded-full bg-fg px-4 py-2 text-sm font-semibold text-surface shadow-lg transition hover:bg-fg/90"
              >
                Essayer avec mon activité
                <ArrowRight aria-hidden="true" className="size-4" />
              </button>
            )
          }
        >
          {node ?? children}
        </BuildFrame>
        <div className="flex flex-wrap items-center gap-2" aria-live={live ? "polite" : "off"}>
          <span className="mr-1 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-fg-muted">
            {live ? (
              <>
                <span className="size-1.5 animate-pulse rounded-full bg-glow" />
                Votre aperçu
              </>
            ) : (
              "Exemple"
            )}
          </span>
          {summary.chips.map((chip, i) => (
            <span key={`${chipsKey}-${chip.label}`} className="chip-in glass inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs" style={{ animationDelay: `${i * 120}ms` }}>
              <span className="text-fg-muted">{chip.label}</span>
              <span className="font-medium text-fg">{chip.value}</span>
              {chip.swatches && (
                <span className="flex -space-x-1" aria-hidden="true">
                  {chip.swatches.map((c, k) => (
                    <span key={k} className="size-3 rounded-full ring-2 ring-white" style={{ background: c }} />
                  ))}
                </span>
              )}
            </span>
          ))}
        </div>
        <p className="text-xs leading-relaxed text-fg-muted">
          {live
            ? `Premier aperçu calculé à partir de votre texte : modèle, couleurs et pages. ${summary.pending ? "Les passages [entre crochets] seront rédigés par l'IA à partir de votre description. " : ""}La génération complète rédige vos textes avec l'IA ; vous relisez avant de publier.`
            : "Exemple construit par le vrai moteur à partir de la description affichée. Écrivez la vôtre pour voir votre propre aperçu."}
        </p>
      </div>
    </div>
  );
}
