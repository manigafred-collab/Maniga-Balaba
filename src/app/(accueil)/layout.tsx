import { Space_Grotesk } from "next/font/google";
import { LandingFooter, LandingHeader } from "@/components/landing/chrome";
import { currentSession } from "@/server/auth/session";

// Page d'accueil : thème sombre, titres en Space Grotesk (textes en Inter).
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-space-grotesk", display: "swap", weight: ["500", "600", "700"] });

export default async function LandingLayout({ children }: { children: React.ReactNode }) {
  const loggedIn = Boolean(await currentSession());
  return (
    <div className={`landing ${grotesk.variable} flex min-h-screen flex-col`}>
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-frost focus:px-4 focus:py-2 focus:text-night">
        Aller au contenu
      </a>
      <LandingHeader loggedIn={loggedIn} />
      <main id="contenu" className="flex-1">
        {children}
      </main>
      <LandingFooter />
    </div>
  );
}
