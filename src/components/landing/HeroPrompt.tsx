"use client";

import { ArrowRight, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

export const MIN_PROMPT = 10;
export const PROMPT_ERROR = "Décrivez votre activité en une phrase au moins (10 caractères).";

/**
 * Le vrai point d'entrée du générateur. Connecté : on part directement vers la
 * génération ; sinon le texte est gardé dans l'adresse de retour et repris
 * après l'inscription.
 */
export function promptTarget(text: string, loggedIn: boolean): string {
  const target = `/app/nouveau?prompt=${encodeURIComponent(text.trim().slice(0, 1500))}`;
  return loggedIn ? target : `/inscription?suite=${encodeURIComponent(target)}`;
}

/** Champ compact (appel final en bas de page). Le héros a son propre atelier (HeroStudio). */
export function HeroPrompt({ loggedIn, id = "prompt" }: { loggedIn: boolean; id?: string }) {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);

  function start(event: React.FormEvent) {
    event.preventDefault();
    if (prompt.trim().length < MIN_PROMPT) {
      setError(PROMPT_ERROR);
      area.current?.focus();
      return;
    }
    router.push(promptTarget(prompt, loggedIn));
  }

  return (
    <form onSubmit={start} className="flex w-full flex-col gap-3" noValidate>
      <label htmlFor={id} className="sr-only">
        Décrivez le site que vous voulez créer
      </label>
      <div className="glass group relative rounded-2xl p-2 shadow-[0_30px_80px_-30px_rgba(124,58,237,0.6)] transition-shadow focus-within:shadow-[0_30px_90px_-25px_rgba(34,211,238,0.55)]">
        <div aria-hidden="true" className="pointer-events-none absolute -inset-px rounded-2xl bg-gradient-to-r from-aurora/50 via-glow/40 to-aurora/50 opacity-40 blur-sm transition-opacity group-focus-within:opacity-80" />
        <div className="relative flex flex-col gap-2 rounded-xl bg-surface/80 p-2 sm:flex-row sm:items-end">
          <Sparkles aria-hidden="true" className="ml-2 mt-3 hidden size-5 shrink-0 text-glow sm:block" />
          <textarea
            ref={area}
            id={id}
            rows={2}
            value={prompt}
            maxLength={1500}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            onChange={(e) => {
              setPrompt(e.target.value);
              if (error) setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) start(e);
            }}
            placeholder="Crée un site pour mon restaurant à Abidjan, cuisine maison, réservation par WhatsApp…"
            className="min-h-16 flex-1 resize-none bg-transparent px-2 py-2.5 text-base text-fg placeholder:text-fg-muted/80 focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-aurora to-[#5b21b6] px-6 font-semibold text-white shadow-[0_10px_30px_-10px_rgba(124,58,237,0.9)] transition hover:brightness-110 active:scale-[0.98]"
          >
            Générer mon site
            <ArrowRight aria-hidden="true" className="size-4" />
          </button>
        </div>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-alert">
          {error}
        </p>
      )}
    </form>
  );
}
