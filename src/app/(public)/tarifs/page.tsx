import { redirect } from "next/navigation";

// Les tarifs ne sont plus publics : ils s'affichent dans l'espace client, après
// connexion. L'ancienne adresse y renvoie (connexion d'abord si besoin).
export default function PricingPage() {
  redirect("/app/abonnement");
}
