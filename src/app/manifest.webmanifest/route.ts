import { PLATFORM } from "@/config/platform";

/**
 * Application installable (écran d'accueil du téléphone) : accès direct à
 * l'espace client. Déclarée seulement par les pages de l'espace client, pas
 * par les sites publiés des clients.
 */
export function GET() {
  const manifest = {
    name: PLATFORM.name,
    short_name: PLATFORM.name,
    description: "Créez et gérez vos sites et vos boutiques.",
    id: "/app",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    background_color: "#fbfaf7",
    theme_color: "#2f2a85",
    lang: "fr",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
  return new Response(JSON.stringify(manifest), { headers: { "content-type": "application/manifest+json", "cache-control": "public, max-age=3600" } });
}
