import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { NavLinks } from "@/components/dashboard/NavLinks";
import { Logo } from "@/components/marketing/chrome";
import { Alert } from "@/components/ui";
import { isAdmin, isStaff, userOrRedirect } from "@/server/auth/guard";
import { simulatedServices } from "@/server/context";

export const metadata: Metadata = { title: "Administration", robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user } = await userOrRedirect("/admin");
  // Un compte sans rôle d'équipe ne voit pas que cette zone existe.
  if (!isStaff(user)) notFound();
  const simulated = simulatedServices();
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex flex-col gap-6 border-b border-line bg-ink px-4 py-5 text-white md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:border-b-0">
        <div className="px-2 [&_a]:text-white">
          <Logo href="/admin" />
          <p className="mt-1 text-xs text-white/60">Administration · {isAdmin(user) ? "administrateur" : "support (lecture)"}</p>
        </div>
        <nav aria-label="Administration" className="[&_a]:text-white/85 [&_a[aria-current=page]]:bg-white/15 [&_a[aria-current=page]]:text-white [&_a:hover]:bg-white/10">
          <NavLinks
            items={[
              { href: "/admin/utilisateurs", label: "Utilisateurs" },
              { href: "/admin/projets", label: "Projets et sites" },
              { href: "/admin/generations", label: "Générations" },
              { href: "/admin/ia", label: "IA et coûts" },
              { href: "/admin/modeles", label: "Modèles" },
              { href: "/admin/signalements", label: "Signalements" },
              { href: "/admin/journal", label: "Journal d'audit" },
            ]}
          />
        </nav>
        <Link href="/app" className="mt-auto rounded-lg px-3 py-2 text-sm text-white/70 hover:bg-white/10">
          ← Espace client
        </Link>
      </aside>
      <main className="min-w-0 flex-1 px-5 py-8 md:px-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-6">
          <Link href="/admin" className="w-fit text-sm font-semibold text-indigo">
            Vue d&apos;ensemble
          </Link>
          {simulated.length > 0 && <Alert tone="warning">Services simulés : {simulated.join(" ; ")}.</Alert>}
          {children}
        </div>
      </main>
    </div>
  );
}
