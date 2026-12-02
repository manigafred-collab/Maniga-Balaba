import type { Metadata } from "next";
import Link from "next/link";
import { TemplateThumb } from "@/components/marketing/TemplateThumb";
import { demoSite, SECTORS } from "@/templates";

export const metadata: Metadata = { title: "Modèles", description: "20 modèles de sites par secteur d'activité." };

export default function TemplatesPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16">
      <h1 className="font-display text-5xl font-semibold tracking-tight">Modèles</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">
        Chaque modèle prévoit les pages et sections utiles à un secteur. La génération en choisit un et l&apos;adapte : couleurs, polices, structure et textes.
      </p>
      <ul className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {SECTORS.map((sector, i) => (
          <li key={sector.id}>
            <Link href={`/modeles/${sector.id}`} className="group flex flex-col gap-3">
              <TemplateThumb site={demoSite(sector.id, i % 3)} height={260} />
              <div>
                <p className="font-semibold group-hover:text-indigo">{sector.label}</p>
                <p className="text-sm text-muted">{sector.description}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
