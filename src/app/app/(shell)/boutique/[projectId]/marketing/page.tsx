import type { Metadata } from "next";
import Link from "next/link";
import { Discounts } from "@/components/boutique/Discounts";
import { Section } from "@/components/boutique/common";
import { SettingsForm } from "@/components/boutique/SettingsForm";
import { boutiqueContext } from "@/server/boutique-context";
import { listDiscountsForUser, listProductsForUser } from "@/server/services/store";

export const metadata: Metadata = { title: "Marketing" };

export default async function MarketingPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const { user, project, settings, readOnly } = await boutiqueContext(projectId);
  const [discounts, products] = await Promise.all([listDiscountsForUser(user, project.id), listProductsForUser(user, project.id)]);
  const withOffers = products.filter((p) => p.offers.length > 0);
  return (
    <div className="flex flex-col gap-5">
      <Discounts projectId={project.id} currency={settings.currency} initial={discounts} readOnly={readOnly} />
      <Section title="Offres par quantité" description="« 2 pour 27 000 », « 3 pour 38 000 »… Elles se règlent dans chaque fiche produit et s'affichent comme des choix dans le formulaire de commande.">
        {withOffers.length === 0 ? (
          <p className="text-sm text-muted">Aucun produit n&apos;a encore d&apos;offre par quantité.</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {withOffers.map((p) => (
              <li key={p.id}>
                <Link href={`/app/boutique/${project.id}/produits/${p.id}`} className="font-semibold text-indigo hover:underline">
                  {p.name}
                </Link>{" "}
                — {p.offers.length} offre{p.offers.length > 1 ? "s" : ""}
              </li>
            ))}
          </ul>
        )}
      </Section>
      <SettingsForm projectId={project.id} initial={settings} parts={["timer"]} readOnly={readOnly} />
    </div>
  );
}
