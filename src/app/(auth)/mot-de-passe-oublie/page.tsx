import type { Metadata } from "next";
import { ForgotForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Mot de passe oublié" };

export default function ForgotPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-semibold">Mot de passe oublié</h1>
        <p className="text-muted">Indiquez votre adresse : nous vous envoyons un lien pour en choisir un nouveau.</p>
      </div>
      <ForgotForm />
    </div>
  );
}
