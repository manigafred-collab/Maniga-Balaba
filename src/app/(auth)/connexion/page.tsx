import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/AuthForms";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { Alert } from "@/components/ui";
import { googleConfigured } from "@/server/auth/google";

export const metadata: Metadata = { title: "Connexion" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ suite?: string; reinitialise?: string; erreur?: string }> }) {
  const { suite, reinitialise, erreur } = await searchParams;
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-3xl font-semibold">Connexion</h1>
      {reinitialise && <Alert tone="success">Mot de passe modifié. Connectez-vous avec le nouveau.</Alert>}
      {erreur && <Alert tone="danger">{erreur.slice(0, 200)}</Alert>}
      {googleConfigured() && <GoogleButton next={suite} />}
      <LoginForm next={suite} />
    </div>
  );
}
