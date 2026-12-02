"use client";

import { useEffect } from "react";

/** Erreur inattendue : message clair, aucune donnée technique montrée au visiteur. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="font-display text-4xl font-semibold tracking-tight">Un problème est survenu</h1>
      <p className="text-muted">
        L&apos;opération n&apos;a pas abouti. Vos données enregistrées ne sont pas perdues. Réessayez ; si le problème continue, contactez le support
        {error.digest ? ` en citant la référence ${error.digest}` : ""}.
      </p>
      <button type="button" onClick={reset} className="rounded-xl bg-indigo px-4 py-2.5 font-semibold text-white">
        Réessayer
      </button>
    </main>
  );
}
