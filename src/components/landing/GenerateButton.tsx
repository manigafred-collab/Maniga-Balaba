import { ArrowRight } from "lucide-react";
import { MagneticLink } from "./Magnetic";

const GENERATOR = "/app/nouveau";

/** Entrée du générateur : directement si connecté, sinon après l'inscription. */
export function generatorHref(loggedIn: boolean): string {
  return loggedIn ? GENERATOR : `/inscription?suite=${encodeURIComponent(GENERATOR)}`;
}

/** Le bouton principal de la page d'accueil. */
export function GenerateButton({ loggedIn, id }: { loggedIn: boolean; id?: string }) {
  return (
    <MagneticLink
      id={id}
      href={generatorHref(loggedIn)}
      className="h-14 rounded-2xl bg-gradient-to-r from-aurora to-[#5b21b6] px-8 text-lg font-semibold text-white shadow-[0_20px_50px_-15px_rgba(124,58,237,0.85)] hover:brightness-110 active:scale-[0.98]"
    >
      Je génère mon site
      <ArrowRight aria-hidden="true" className="size-5" />
    </MagneticLink>
  );
}
