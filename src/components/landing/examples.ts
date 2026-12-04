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
