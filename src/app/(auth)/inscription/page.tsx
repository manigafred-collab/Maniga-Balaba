import type { Metadata } from "next";
import { SignupForm } from "@/components/auth/AuthForms";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { googleConfigured } from "@/server/auth/google";
import { turnstileSiteKey } from "@/server/auth/turnstile";

export const metadata: Metadata = { title: "Créer un compte" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ suite?: string }> }) {
  const { suite } = await searchParams;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-semibold">Créer votre compte</h1>
        <p className="text-muted">Gratuit, sans carte bancaire. Votre premier site dans quelques instants.</p>
      </div>
      {googleConfigured() && <GoogleButton next={suite ?? "/app/nouveau"} />}
      <SignupForm next={suite} turnstileSiteKey={turnstileSiteKey()} />
    </div>
  );
}
