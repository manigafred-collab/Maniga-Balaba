import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-sm font-semibold text-muted">Erreur 404</p>
      <h1 className="font-display text-4xl font-semibold tracking-tight">Page introuvable</h1>
      <p className="text-muted">Cette page n&apos;existe pas, a été déplacée, ou vous n&apos;avez pas accès à ce contenu.</p>
      <Link href="/" className="rounded-xl bg-indigo px-4 py-2.5 font-semibold text-white">
        Retour à l&apos;accueil
      </Link>
    </main>
  );
}
