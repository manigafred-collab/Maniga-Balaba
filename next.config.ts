import type { NextConfig } from "next";

// Politique de sécurité du contenu. Seuls scripts externes admis : les pixels
// publicitaires Meta et TikTok, chargés uniquement sur les sites publiés dont la
// boutique les a configurés. Les styles et scripts « inline » restent nécessaires
// à Next.js sans nonce ; le contenu généré par l'IA n'est jamais du code.
const PIXELS_SCRIPT = "https://connect.facebook.net https://analytics.tiktok.com";
// Vérification anti-robots de l'inscription (Cloudflare Turnstile), si configurée.
const TURNSTILE = "https://challenges.cloudflare.com";
const PIXELS_CONNECT = "https://www.facebook.com https://connect.facebook.net https://analytics.tiktok.com https://*.tiktok.com";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${PIXELS_SCRIPT} ${TURNSTILE}` + (process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'"),
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  `connect-src 'self' ${PIXELS_CONNECT}`,
  `frame-src ${TURNSTILE}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://checkout.stripe.com",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // HTTPS obligatoire une fois servi en HTTPS (ignoré par les navigateurs en HTTP local).
  ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // L'atelier et l'espace client ne doivent jamais être affichés dans un cadre tiers.
      { source: "/app/:path*", headers: [{ key: "X-Frame-Options", value: "DENY" }] },
      { source: "/admin/:path*", headers: [{ key: "X-Frame-Options", value: "DENY" }] },
    ];
  },
};

export default nextConfig;
