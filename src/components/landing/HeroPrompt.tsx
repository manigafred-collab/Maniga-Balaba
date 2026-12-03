"use client";

import { ArrowRight, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

const SUGGESTIONS = [
  { label: "Restaurant à Abidjan", text: "Restaurant de cuisine ivoirienne à Abidjan, plats du jour et réservation par WhatsApp." },
  { label: "Boutique à Dakar", text: "Boutique de sacs et de bijoux à Dakar, livraison à domicile et paiement à la livraison." },
  { label: "École à Lomé", text: "École privée de la maternelle au collège à Lomé, inscriptions ouvertes pour la rentrée." },
  { label: "Agence immobilière", text: "Agence immobilière à Douala : vente et location d'appartements et de villas." },
  { label: "Salon de coiffure", text: "Salon de coiffure et d'esthétique à Cotonou, prise de rendez-vous par WhatsApp." },
];

/**
 * Le vrai point d'entrée du générateur. Connecté : on part directement vers la
 * génération ; sinon le texte est gardé dans l'adresse de retour et repris
 * après l'inscription.
 */
export function HeroPrompt({ loggedIn, id = "prompt", compact = false }: { loggedIn: boolean; id?: string; compact?: boolean }) {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);

  function start(event: React.FormEvent) {
    event.preventDefault();
    const text = prompt.trim();
    if (text.length < 10) {
      setError("Décrivez votre activité en une phrase au moins (10 caractères).");
      area.current?.focus();
      return;
    }
    const target = `/app/nouveau?prompt=${encodeURIComponent(text.slice(0, 1500))}`;
    router.push(loggedIn ? target : `/inscription?suite=${encodeURIComponent(target)}`);
  }

  return (
    <form onSubmit={start} className="flex w-full flex-col gap-3" noValidate>
      <label htmlFor={id} className="sr-only">
        Décrivez le site que vous voulez créer
      </label>
      <div className="glass group relative rounded-2xl p-2 shadow-[0_30px_80px_-30px_rgba(124,58,237,0.6)] transition-shadow focus-within:shadow-[0_30px_90px_-25px_rgba(34,211,238,0.55)]">
        <div aria-hidden="true" className="pointer-events-none absolute -inset-px rounded-2xl bg-gradient-to-r from-aurora/50 via-glow/40 to-aurora/50 opacity-40 blur-sm transition-opacity group-focus-within:opacity-80" />
        <div className="relative flex flex-col gap-2 rounded-xl bg-night/80 p-2 sm:flex-row sm:items-end">
          <Sparkles aria-hidden="true" className="ml-2 mt-3 hidden size-5 shrink-0 text-glow sm:block" />
          <textarea
            ref={area}
            id={id}
            rows={compact ? 2 : 3}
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
            placeholder="Ex. : un site pour mon restaurant à Abidjan, cuisine maison, réservation par WhatsApp"
            className="min-h-16 flex-1 resize-none bg-transparent px-2 py-2.5 text-base text-frost placeholder:text-mist/80 focus:outline-none"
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
        <p id={`${id}-error`} role="alert" className="text-sm text-[#fca5a5]">
          {error}
        </p>
      )}
      {!compact && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Exemples de descriptions">
          <span className="text-[13px] text-mist">Essayez :</span>
          {SUGGESTIONS.map((s) => (
            <button
              key={s.label}
              type="button"
              title={s.text}
              onClick={() => {
                setPrompt(s.text);
                setError(null);
                area.current?.focus();
              }}
              className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[13px] text-mist transition hover:border-glow/50 hover:text-frost"
            >
              {s.label}
            </button>
          ))}
        </div>
      )}
    </form>
  );
}
