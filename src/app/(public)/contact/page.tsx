import type { Metadata } from "next";
import { ContactForm } from "@/components/marketing/forms";

export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-xl px-5 py-16">
      <h1 className="font-display text-5xl font-semibold tracking-tight">Contact</h1>
      <p className="mt-4 mb-8 text-lg text-muted">Une question sur la plateforme ou votre abonnement ? Écrivez-nous.</p>
      <ContactForm />
    </div>
  );
}
