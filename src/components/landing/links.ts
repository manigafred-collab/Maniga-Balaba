// Adresses du parcours d'entrée (module sans dépendance : utilisable côté serveur et navigateur).

const GENERATOR = "/app/nouveau";

/** Génération complète avec une description : directement si connecté, sinon après l'inscription. */
export function promptTarget(text: string, loggedIn: boolean): string {
  const target = `${GENERATOR}?prompt=${encodeURIComponent(text.trim().slice(0, 1500))}`;
  return loggedIn ? target : `/inscription?suite=${encodeURIComponent(target)}`;
}

/** Bouton principal : connecté, on va au générateur ; sinon à l'essai sans compte. */
export function generatorHref(loggedIn: boolean): string {
  return loggedIn ? GENERATOR : "/essai";
}

/** Essai prérempli avec la description d'exemple d'un métier. */
export function trialHref(example: string): string {
  return `/essai?exemple=${encodeURIComponent(example)}`;
}

/** Contact WhatsApp de l'équipe, s'il est configuré (chiffres uniquement, indicatif compris). */
export function supportWhatsApp(): string | null {
  const digits = (process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP ?? "").replace(/\D/g, "");
  return digits.length >= 8 ? `https://wa.me/${digits}` : null;
}
