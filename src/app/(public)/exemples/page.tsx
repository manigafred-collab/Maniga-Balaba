import type { Metadata } from "next";
import Link from "next/link";
import { TemplateThumb } from "@/components/marketing/TemplateThumb";
import { composeSite, hashString } from "@/templates";
import type { SectorId } from "@/site/constants";

export const metadata: Metadata = { title: "Exemples" };

// Exemples produits par le moteur Express à partir de demandes types, en mode
// démonstration : les noms et entreprises sont fictifs.
const EXAMPLES: { prompt: string; name: string; city: string; sector: SectorId; animation: "subtle" | "premium" }[] = [
  { prompt: "Maquis moderne, grillades et attiéké, ambiance familiale", name: "Le Grand Baobab", city: "Abidjan", sector: "restaurant", animation: "premium" },
  { prompt: "Résidence hôtelière calme près de la plage", name: "Villa Lagune", city: "Grand-Bassam", sector: "hotel", animation: "premium" },
  { prompt: "Centre de formation en informatique pour adultes", name: "Code Savane", city: "Ouagadougou", sector: "formation", animation: "subtle" },
  { prompt: "Électricien et climatisation, dépannage rapide", name: "Froid Express", city: "Dakar", sector: "artisan", animation: "subtle" },
  { prompt: "Application de gestion de tontines", name: "Tontina", city: "", sector: "saas", animation: "premium" },
  { prompt: "Association d'aide aux enfants scolarisés", name: "Cartables Solidaires", city: "Cotonou", sector: "association", animation: "subtle" },
];

export default function ExamplesPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16">
      <h1 className="font-display text-5xl font-semibold tracking-tight">Exemples</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">
        Des sites générés à partir de demandes types. Les entreprises sont fictives ; les textes sont ceux des modèles, avant rédaction par l&apos;IA.
      </p>
      <ul className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {EXAMPLES.map((ex) => {
          const site = composeSite({ name: ex.name, city: ex.city, sector: ex.sector, language: "fr", contact: { email: "", phone: "", whatsapp: "", address: "" }, seed: hashString(ex.prompt), animation: ex.animation });
          return (
            <li key={ex.name} className="flex flex-col gap-3">
              <TemplateThumb site={site} height={280} />
              <p className="font-semibold">{ex.name}</p>
              <p className="text-sm text-muted">« {ex.prompt} »</p>
            </li>
          );
        })}
      </ul>
      <p className="mt-12">
        <Link href="/inscription" className="font-semibold text-indigo underline underline-offset-4">
          Essayer avec votre activité
        </Link>
      </p>
    </div>
  );
}
