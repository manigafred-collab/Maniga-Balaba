import { NextResponse, type NextRequest } from "next/server";
import { RESERVED_SUBDOMAINS } from "@/config/platform";

// Routage multi-tenant. Un seul déploiement sert la plateforme et tous les sites :
//   app.exemple.com / exemple.com      → la plateforme
//   monsite.exemple.com                 → /s/monsite (site publié)
//   www.domaine-du-client.com           → /d/www.domaine-du-client.com (domaine personnel vérifié)
// En local : http://monsite.localhost:3000

const ROOT = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000").toLowerCase();
const ROOT_HOST = ROOT.split(":")[0];
const APP_HOSTS = new Set(
  [ROOT_HOST, `www.${ROOT_HOST}`, `app.${ROOT_HOST}`, "localhost", "127.0.0.1", ...(process.env.APP_HOSTS ?? "").split(",")]
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean),
);

export function proxy(request: NextRequest) {
  const hostname = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(":")[0].toLowerCase();
  const { pathname } = request.nextUrl;

  if (!hostname || APP_HOSTS.has(hostname) || hostname.endsWith(".vercel.app")) return NextResponse.next();
  // API (formulaires des sites), fichiers téléversés et icônes : communs à tous les hôtes.
  if (pathname.startsWith("/api/") || pathname.startsWith("/uploads/") || /^\/(icon|apple-icon)[\w-]*\.png$/.test(pathname)) return NextResponse.next();

  const url = request.nextUrl.clone();
  const rest = pathname === "/" ? "" : pathname;

  if (hostname.endsWith(`.${ROOT_HOST}`)) {
    const sub = hostname.slice(0, -(ROOT_HOST.length + 1));
    if (!/^[a-z0-9-]{1,63}$/.test(sub) || RESERVED_SUBDOMAINS.has(sub)) return NextResponse.next();
    url.pathname = `/s/${sub}${rest}`;
    return NextResponse.rewrite(url);
  }

  url.pathname = `/d/${hostname}${rest}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // robots.txt et sitemap.xml passent aussi par le proxy : chaque site publié a les siens.
  matcher: ["/((?!_next/|favicon.ico).*)"],
};
