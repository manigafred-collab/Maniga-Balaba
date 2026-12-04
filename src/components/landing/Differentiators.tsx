import { BedDouble, Check, GraduationCap, Hammer, House, Scissors, ShoppingBag, Stethoscope, Utensils, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { SECTOR_EXAMPLES } from "./examples";
import { trialHref } from "./links";

// Sections qui distinguent la plateforme : un site pour chaque métier, aucun
// contenu inventé, et une comparaison factuelle (sans nommer de concurrent).

const ICONS: Record<(typeof SECTOR_EXAMPLES)[number]["id"], LucideIcon> = {
  restaurant: Utensils,
  boutique: ShoppingBag,
  ecole: GraduationCap,
  sante: Stethoscope,
  beaute: Scissors,
  hotel: BedDouble,
  artisan: Hammer,
  immobilier: House,
};

/** « Pour qui ? » : chaque métier ouvre l'essai avec un exemple de description. */
export function ForWhom() {
  return (
    <nav aria-label="Essayer pour un métier" className="flex flex-col items-center gap-3">
      <p className="text-sm font-semibold text-fg">Vitrine, boutique ou les deux : un site pour chaque métier</p>
      <ul className="flex max-w-2xl flex-wrap justify-center gap-2">
        {SECTOR_EXAMPLES.map((ex) => {
          const Icon = ICONS[ex.id];
          return (
            <li key={ex.id}>
              <Link
                href={trialHref(ex.id)}
                className="glass inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium text-fg transition hover:-translate-y-0.5 hover:border-aurora/50"
              >
                <Icon aria-hidden="true" className="size-4 text-aurora" />
                {ex.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Avant / après : ce qu'une IA invente ailleurs, ce que la plateforme laisse à compléter. */
export function Honesty() {
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <div className="relative overflow-hidden rounded-3xl border border-rose-200 bg-white p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-rose-700">Ce que certains générateurs écrivent à votre place</p>
        <div className="mt-6 rounded-2xl bg-slate-50 p-5 text-slate-500" aria-hidden="true">
          <p className="text-lg tracking-widest text-amber-400 line-through decoration-rose-500/70">★★★★★</p>
          <p className="mt-1 text-sm font-semibold line-through decoration-rose-500/70">4,9 sur 5 · 12 480 clients satisfaits</p>
          <p className="mt-4 text-base italic leading-relaxed line-through decoration-rose-500/70">« Le meilleur achat de ma vie, livraison ultra rapide, je recommande à 100 % ! »</p>
          <p className="mt-2 text-sm line-through decoration-rose-500/70">Awa K., cliente vérifiée</p>
        </div>
        <span className="absolute right-6 top-20 rotate-[-10deg] rounded-lg border-2 border-rose-600 px-3 py-1 text-sm font-black uppercase tracking-widest text-rose-600 sm:right-10">
          Inventé
        </span>
        <p className="mt-5 text-sm leading-relaxed text-fg-muted">Une boutique créée il y a cinq minutes n&apos;a pas encore de clients. Ces avis et ces chiffres trompent vos visiteurs.</p>
      </div>
      <div className="relative overflow-hidden rounded-3xl border border-aurora/30 bg-white p-6 shadow-[0_30px_80px_-40px_rgba(124,58,237,0.6)] sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-glow">Ce que l&apos;IA laisse sur votre site</p>
        <div className="mt-6 rounded-2xl border border-dashed border-aurora/40 bg-aurora/5 p-5" aria-hidden="true">
          <p className="font-grotesk text-lg font-bold text-fg">Ils nous font confiance</p>
          <p className="mt-3 text-base leading-relaxed text-fg">« [Collez ici un avis réel d&apos;un client, avec son accord] »</p>
          <p className="mt-2 text-sm font-semibold text-fg-muted">[Prénom N.]</p>
        </div>
        <ul className="mt-5 flex flex-col gap-2 text-sm text-fg-muted">
          {["Aucun avis, aucune note, aucun chiffre de ventes inventé", "Aucun prix deviné : vous fixez vos prix", "Vous complétez avec de vrais avis, ou vous retirez la section"].map((t) => (
            <li key={t} className="flex items-start gap-2">
              <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-glow" />
              {t}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const ROWS: { label: string; us: string; agency: string; alone: string }[] = [
  { label: "Pour commencer", us: "Une phrase qui décrit votre activité", agency: "Un cahier des charges, puis un devis", alone: "Un modèle vide à remplir" },
  { label: "Premier aperçu", us: "Dès le début de la génération", agency: "Après plusieurs échanges", alone: "Quand vous l'avez construit" },
  { label: "Changer un texte ou un prix", us: "Vous-même, en un clic ou par l'assistant", agency: "Sur demande au prestataire", alone: "Vous-même, si vous maîtrisez l'outil" },
  { label: "Boutique avec paiement à la livraison", us: "Incluse : commandes, confirmation, livreurs", agency: "À développer en plus", alone: "Extensions à installer et configurer" },
  { label: "Avis et chiffres inventés", us: "Jamais : ce qui manque reste [entre crochets]", agency: "Selon le prestataire", alone: "Selon l'outil" },
  { label: "Pour démarrer", us: "Gratuit, sans carte bancaire", agency: "Selon devis", alone: "Abonnement à l'outil" },
];

/** Comparaison avec les deux autres façons de faire un site (sans nommer d'entreprise). */
export function Comparison({ name }: { name: string }) {
  return (
    <>
    <p className="mb-3 text-xs text-fg-muted md:hidden">Faites glisser le tableau pour voir les trois colonnes.</p>
    <div className="-mx-5 overflow-x-auto px-5 pb-2 [&::-webkit-scrollbar]:hidden">
      <table className="w-full min-w-[680px] border-separate border-spacing-0 text-left text-sm">
        <caption className="sr-only">Comparaison entre {name}, un prestataire et un outil classique utilisé seul</caption>
        <thead>
          <tr>
            <th scope="col" className="w-[22%] p-3" />
            <th scope="col" className="rounded-t-2xl border-x border-t border-aurora/40 bg-aurora/10 p-4 font-grotesk text-base font-bold text-aurora">
              {name}
            </th>
            <th scope="col" className="p-4 font-grotesk text-base font-bold text-fg">
              Un prestataire
            </th>
            <th scope="col" className="p-4 font-grotesk text-base font-bold text-fg">
              Seul, avec un outil classique
            </th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((r, i) => (
            <tr key={r.label}>
              <th scope="row" className="border-t border-fg/10 p-3 align-top font-semibold text-fg">
                {r.label}
              </th>
              <td className={`border-x border-t border-aurora/40 border-t-aurora/20 bg-aurora/5 p-3 align-top font-medium text-fg ${i === ROWS.length - 1 ? "rounded-b-2xl border-b" : ""}`}>
                <span className="flex items-start gap-2">
                  <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-glow" />
                  {r.us}
                </span>
              </td>
              <td className="border-t border-fg/10 p-3 align-top text-fg-muted">{r.agency}</td>
              <td className="border-t border-fg/10 p-3 align-top text-fg-muted">{r.alone}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  );
}
