import type { Metadata } from "next";
import { ReportForm } from "@/components/marketing/forms";

export const metadata: Metadata = { title: "Signaler un site" };

export default function ReportPage() {
  return (
    <div className="mx-auto max-w-xl px-5 py-16">
      <h1 className="font-display text-5xl font-semibold tracking-tight">Signaler un site</h1>
      <p className="mt-4 mb-8 text-lg text-muted">Un site publié avec la plateforme vous semble frauduleux ou illicite ? Dites-le-nous.</p>
      <ReportForm />
    </div>
  );
}
