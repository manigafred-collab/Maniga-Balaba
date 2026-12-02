import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui";
import { verifyEmail } from "@/server/services/accounts";

export const metadata: Metadata = { title: "Vérification de l'adresse e-mail" };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ jeton?: string }> }) {
  const { jeton } = await searchParams;
  const ok = jeton ? await verifyEmail(jeton) : false;
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-3xl font-semibold">Vérification</h1>
      {ok ? (
        <Alert tone="success">Adresse confirmée. Vous pouvez maintenant publier vos sites.</Alert>
      ) : (
        <Alert tone="danger">Ce lien n&apos;est plus valide ou a déjà été utilisé. Vous pouvez en demander un nouveau depuis vos paramètres.</Alert>
      )}
      <Link href="/app" className="font-semibold text-indigo">Aller à mon espace</Link>
    </div>
  );
}
