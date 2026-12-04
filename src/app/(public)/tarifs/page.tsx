import { redirect } from "next/navigation";
import { currentSession } from "@/server/auth/session";

// Les tarifs ne sont plus publics : ils s'affichent dans l'espace client
// (Abonnement et factures). Sans session, on passe par la connexion avec ce
// retour explicite (la mise en page de l'espace client renverrait sinon vers
// l'accueil de l'espace au lieu de la page des offres).
export default async function PricingPage() {
  const target = "/app/abonnement";
  if (await currentSession()) redirect(target);
  redirect(`/connexion?suite=${encodeURIComponent(target)}`);
}
