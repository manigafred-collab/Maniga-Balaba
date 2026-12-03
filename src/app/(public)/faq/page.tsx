import type { Metadata } from "next";
import { PLATFORM } from "@/config/platform";

export const metadata: Metadata = { title: "Questions fréquentes" };

const FAQ: [string, string][] = [
  ["Faut-il savoir coder ?", "Non. Vous décrivez votre activité, puis vous modifiez le site en cliquant ou en écrivant à l'assistant."],
  ["Combien de temps prend la création ?", "La mise en page s'affiche en quelques secondes ; les textes sont ensuite rédigés page par page. Notre objectif est un premier aperçu complet en moins de deux minutes ; les temps réels sont mesurés et peuvent varier selon la charge et votre connexion."],
  ["L'IA invente-t-elle des informations ?", "Elle est configurée pour ne jamais inventer d'avis clients, de chiffres, de récompenses ni de prix. Ce qu'elle ignore reste entre [crochets] pour que vous le complétiez avant de publier."],
  ["Puis-je revenir en arrière ?", "Oui : annuler et rétablir pendant l'édition, versions enregistrées, restauration d'une version, et retour à une version publiée précédente. Restaurer ne supprime rien."],
  ["Puis-je utiliser mon propre nom de domaine ?", "Oui, à partir de l'offre Starter. Vous ajoutez un enregistrement DNS chez votre registraire ; la plateforme le vérifie."],
  ["Mon site peut-il vendre en ligne ?", "Oui : chaque site peut avoir une boutique. Vos clients commandent sur le site et paient à la livraison ; vous suivez les commandes, les confirmations et les livraisons depuis votre espace. Le paiement en ligne (Mobile Money, carte) n'est pas encore disponible sur les boutiques."],
  ["Où sont stockées mes données ?", `Chez l'hébergeur choisi par l'exploitant de ${PLATFORM.name}. Les données de chaque client sont isolées et les mots de passe ne sont jamais stockés en clair.`],
];

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-16">
      <h1 className="font-display text-5xl font-semibold tracking-tight">Questions fréquentes</h1>
      <div className="mt-10 flex flex-col divide-y divide-line border-y border-line">
        {FAQ.map(([q, a]) => (
          <details key={q} className="group py-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-lg font-semibold [&::-webkit-details-marker]:hidden">
              {q}
              <span aria-hidden="true" className="text-2xl text-muted transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="mt-3 leading-relaxed text-muted">{a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
