"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

const EXAMPLES = [
  "Restaurant de cuisine ivoirienne à Abidjan, réservation par WhatsApp",
  "Cabinet d'avocats en droit des affaires à Dakar, ton sobre et élégant",
  "Salon de coiffure et tresses à Lomé, prise de rendez-vous",
  "Agence immobilière à Douala : vente, location et gestion locative",
];

/** Démonstration du générateur : le prompt est transmis à l'atelier après connexion. */
export function PromptStarter() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");

  function start(event: React.FormEvent) {
    event.preventDefault();
    const target = `/app/nouveau?prompt=${encodeURIComponent(prompt.trim())}`;
    router.push(`/inscription?suite=${encodeURIComponent(target)}`);
  }

  return (
    <form onSubmit={start} className="flex w-full max-w-2xl flex-col gap-3">
      <label htmlFor="prompt" className="sr-only">
        Décrivez votre activité
      </label>
      <div className="flex flex-col gap-2 rounded-2xl border border-line bg-white p-2 shadow-[0_20px_50px_-30px_rgba(47,42,133,0.45)] sm:flex-row">
        <textarea
          id="prompt"
          rows={2}
          required
          minLength={10}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ex. : un site pour mon restaurant à Abidjan, cuisine maison, réservation par WhatsApp"
          className="min-h-14 flex-1 resize-none rounded-xl px-3 py-2.5 text-[15px] text-ink placeholder:text-[#8a8996] focus:outline-none"
        />
        <button type="submit" className="inline-flex h-12 items-center justify-center gap-2 self-stretch rounded-xl bg-indigo px-5 font-semibold text-white hover:bg-indigo-dark sm:self-end">
          Créer mon site
          <ArrowRight aria-hidden="true" className="size-4" />
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {EXAMPLES.map((ex) => (
          <button key={ex} type="button" onClick={() => setPrompt(ex)} className="rounded-full border border-line bg-white px-3 py-1.5 text-left text-[13px] text-muted hover:border-ink hover:text-ink">
            {ex}
          </button>
        ))}
      </div>
    </form>
  );
}
