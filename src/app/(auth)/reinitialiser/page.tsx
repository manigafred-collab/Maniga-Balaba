import type { Metadata } from "next";
import Link from "next/link";
import { ResetForm } from "@/components/auth/AuthForms";
import { Alert } from "@/components/ui";

export const metadata: Metadata = { title: "Nouveau mot de passe" };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ jeton?: string }> }) {
  const { jeton } = await searchParams;
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-3xl font-semibold">Nouveau mot de passe</h1>
      {jeton ? (
        <ResetForm token={jeton} />
      ) : (
        <Alert tone="danger">
          Lien incomplet. <Link href="/mot-de-passe-oublie" className="underline">Demandez un nouveau lien</Link>.
        </Alert>
      )}
    </div>
  );
}
