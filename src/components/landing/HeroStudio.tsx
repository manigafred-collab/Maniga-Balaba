"use client";

import { ArrowRight, Check, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { HERO_EXAMPLES, HERO_SUGGESTIONS } from "./examples";
import { MIN_PROMPT, PROMPT_ERROR, promptTarget } from "./HeroPrompt";

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Générateur du héros : le champ est la première chose à faire. Tant que le
 * visiteur n'a pas commencé, des exemples s'écrivent et s'effacent dans le champ
 * (jamais avec « mouvements réduits ») ; ils disparaissent dès qu'il clique.
 */
export function HeroStudio({ loggedIn }: { loggedIn: boolean }) {
  const router = useRouter();
  const root = useRef<HTMLFormElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [ghost, setGhost] = useState(HERO_EXAMPLES[0]);
  const auto = useRef(true);
  const visible = useRef(true);

  const stopAuto = useCallback(() => {
    if (!auto.current) return;
    auto.current = false;
    setGhost("");
  }, []);

  useEffect(() => {
    const io = new IntersectionObserver(([entry]) => (visible.current = entry.isIntersecting), { threshold: 0.1 });
    if (root.current) io.observe(root.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      auto.current = false;
      setGhost("");
      return () => io.disconnect();
    }
    let cancelled = false;
    const stopped = () => cancelled || !auto.current;
    (async () => {
      await wait(2600);
      let i = 0;
      while (!stopped()) {
        if (!visible.current || document.hidden) {
          await wait(700);
          continue;
        }
        const current = HERO_EXAMPLES[i % HERO_EXAMPLES.length];
        for (let c = current.length; c >= 0; c -= 5) {
          if (stopped()) return;
          setGhost(current.slice(0, c));
          await wait(12);
        }
        i++;
        const next = HERO_EXAMPLES[i % HERO_EXAMPLES.length];
        for (let c = 0; c <= next.length; c += 2) {
          if (stopped()) return;
          setGhost(next.slice(0, c));
          await wait(24);
        }
        setGhost(next);
        await wait(2800);
      }
    })();
    return () => {
      cancelled = true;
      io.disconnect();
    };
  }, []);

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

  return (
    <form ref={root} onSubmit={submit} noValidate className="flex w-full flex-col gap-3">
      <label htmlFor="prompt" className="text-sm font-semibold text-fg">
        Décrivez votre site <span className="font-normal text-fg-muted">· une phrase suffit</span>
      </label>
      <div className="glass group relative rounded-2xl p-2 text-left shadow-[0_30px_80px_-30px_rgba(124,58,237,0.55)] transition-shadow focus-within:shadow-[0_30px_90px_-25px_rgba(34,211,238,0.5)]">
        <div aria-hidden="true" className="pointer-events-none absolute -inset-px rounded-2xl bg-gradient-to-r from-aurora/50 via-glow/40 to-aurora/50 opacity-40 blur-sm transition-opacity group-focus-within:opacity-80" />
        <div className="relative flex flex-col rounded-xl bg-surface/80">
          <div className="relative">
            <textarea
              ref={area}
              id="prompt"
              rows={3}
              value={text}
              maxLength={1500}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "prompt-error" : "prompt-aide"}
              onFocus={() => {
                setFocused(true);
                stopAuto();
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
              className="block min-h-36 w-full resize-none bg-transparent px-4 pb-2 pt-3.5 text-[17px] leading-relaxed text-fg placeholder:text-fg-muted/80 focus:outline-none sm:min-h-28"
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
              Votre activité, votre ville et ce que vous voulez mettre en avant.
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
      <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Exemples de descriptions">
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
              area.current?.focus();
            }}
            className="rounded-full border border-fg/10 bg-white/60 px-3 py-1.5 text-[13px] text-fg-muted transition hover:border-aurora/40 hover:text-fg"
          >
            {s.label}
          </button>
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-fg-muted">
        {["Gratuit pour commencer, sans carte bancaire", "Aucune ligne de code", "Vous relisez tout avant de publier"].map((t) => (
          <li key={t} className="flex items-center gap-2">
            <Check aria-hidden="true" className="size-4 text-glow" />
            {t}
          </li>
        ))}
      </ul>
    </form>
  );
}
