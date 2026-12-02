import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/AuthForms";
import { Alert } from "@/components/ui";

export const metadata: Metadata = { title: "Connexion" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ suite?: string; reinitialise?: string }> }) {
  const { suite, reinitialise } = await searchParams;
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-3xl font-semibold">Connexion</h1>
      {reinitialise && <Alert tone="success">Mot de passe modifié. Connectez-vous avec le nouveau.</Alert>}
      <LoginForm next={suite} />
    </div>
  );
}
