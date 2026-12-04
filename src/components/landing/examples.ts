// Textes d'exemple de la page d'accueil (aucune dépendance : importable partout
// sans embarquer le moteur dans le premier chargement).

/** Descriptions d'exemple construites par le moteur (démonstration de la page d'accueil). */
export const HERO_EXAMPLES = [
  "Crée un site pour mon restaurant « Chez Tantie Awa » à Abidjan : cuisine ivoirienne, plats du jour, réservation par WhatsApp. Couleurs : vert et orange.",
  "Crée un site pour mon hôtel « Villa Lagune » à Grand-Bassam : chambres vue mer, piscine, réservation par WhatsApp.",
  "Crée un site pour mon école « Collège Victor Hugo » à Lomé, de la maternelle à la 3e. Couleurs : bleu marine et doré.",
  "Crée un site pour mon agence immobilière « Immo Horizon » à Douala : vente et location d'appartements et de villas.",
  "Crée un site pour mon salon de coiffure « Belle Nappy » à Cotonou : tresses, soins, rendez-vous par WhatsApp. Couleurs : rose et prune.",
];

/** Un exemple de description par métier (essai sans compte). Sans nom inventé : le visiteur complète. */
export const SECTOR_EXAMPLES = [
  { id: "restaurant", label: "Restaurant", text: "Crée un site pour mon restaurant à Abidjan : cuisine ivoirienne, plats du jour, réservation par WhatsApp." },
  { id: "boutique", label: "Boutique", text: "Crée une boutique en ligne de sacs et de bijoux à Dakar, avec livraison à domicile et paiement à la livraison." },
  { id: "ecole", label: "École", text: "Crée un site pour mon école privée à Lomé, de la maternelle au collège, inscriptions ouvertes." },
  { id: "sante", label: "Santé", text: "Crée un site pour mon cabinet médical à Douala : consultations, prise de rendez-vous par téléphone." },
  { id: "beaute", label: "Beauté", text: "Crée un site pour mon salon de coiffure à Cotonou, avec prise de rendez-vous par WhatsApp." },
  { id: "hotel", label: "Hôtel", text: "Crée un site pour mon hôtel à Grand-Bassam : chambres vue mer, réservation par WhatsApp." },
  { id: "artisan", label: "Artisan", text: "Crée un site pour ma menuiserie à Ouagadougou : meubles sur mesure, portes et fenêtres." },
  { id: "immobilier", label: "Immobilier", text: "Crée un site pour mon agence immobilière à Douala : vente et location d'appartements et de villas." },
] as const;

export interface PreviewChip {
  label: string;
  value: string;
  swatches?: string[];
}

/** Ce que le moteur a compris d'une description (sans le site lui-même). */
export interface PreviewSummary {
  signature: string;
  labels: string[];
  chips: PreviewChip[];
  host: string;
  fontsHref: string;
  /** L'accroche contient encore des [crochets] que l'IA remplira. */
  pending: boolean;
}
