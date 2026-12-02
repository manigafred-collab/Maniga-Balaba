// Garde-fou contre les affirmations inventées. Un texte rédigé par l'IA est
// refusé s'il introduit un chiffre, une distinction, une garantie, un label ou
// un avis qui ne figure ni dans le texte d'origine ni dans ce que le client a écrit.

function norm(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[’']/g, " ");
}

/** Expressions qui engagent l'entreprise : elles doivent venir du client. */
const CLAIM_WORDS = [
  "garanti",
  "garantie",
  "certifie",
  "certification",
  "agree",
  "labellise",
  "label ",
  "prime",
  "recompense",
  "laureat",
  "trophee",
  "medaille",
  "n°1",
  "n° 1",
  "numero 1",
  "numero un",
  "leader",
  "meilleur",
  "le plus grand",
  "le moins cher",
  "satisfait ou rembourse",
  "clients satisfaits",
  "avis client",
  "etoiles",
  "temoignage",
  "award",
  "best ",
  "guarantee",
  "certified",
  "#1",
  "number one",
  "top 1",
];

/** Nombres présents dans un texte (12, 4,5, 2019, 98 %…). */
function numbers(text: string): string[] {
  return (text.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => n.replace(",", "."));
}

/**
 * Renvoie la raison du refus si `after` introduit une affirmation absente de
 * `before` et de `source` (demande du client, informations fournies), sinon null.
 */
export function introducedClaim(before: string, after: string, source: string): string | null {
  const known = `${before}\n${source}`;
  const knownNumbers = new Set(numbers(known));
  const newNumber = numbers(after).find((n) => !knownNumbers.has(n));
  if (newNumber) return `chiffre non fourni (${newNumber})`;
  const a = norm(after);
  const k = norm(known);
  const word = CLAIM_WORDS.find((w) => a.includes(w) && !k.includes(w));
  if (word) return `affirmation non fournie (« ${word.trim()} »)`;
  return null;
}
