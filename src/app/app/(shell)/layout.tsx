import Link from "next/link";
import { LogoutButton } from "@/components/dashboard/LogoutButton";
import { NavLinks } from "@/components/dashboard/NavLinks";
import { PushToggle } from "@/components/dashboard/PushToggle";
import { Logo } from "@/components/marketing/chrome";
import { Alert } from "@/components/ui";
import { isStaff } from "@/server/auth/guard";
import { WorkspaceSwitcher } from "@/components/team/Team";
import { appContext, simulatedServices } from "@/server/context";
import { getRepo } from "@/server/db";

export default async function ShellLayout({ children }: { children: React.ReactNode }) {
  const { user, workspace } = await appContext("/app");
  const simulated = simulatedServices();
  const workspaces = await (await getRepo()).listWorkspacesForUser(user.id);
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex flex-col gap-6 border-b border-line bg-white px-4 py-5 md:sticky md:top-0 md:h-screen md:w-64 md:shrink-0 md:border-b-0 md:border-r">
        <div className="px-2">
          <Logo href="/app" />
        </div>
        <WorkspaceSwitcher current={workspace.id} workspaces={workspaces.map((w) => ({ id: w.id, name: w.name, role: w.role }))} />
        <Link href="/app/nouveau" className="rounded-xl bg-indigo px-4 py-2.5 text-center font-semibold text-white hover:bg-indigo-dark">
          Nouveau site
        </Link>
        <nav aria-label="Espace client">
          <NavLinks
            items={[
              { href: "/app", label: "Vue générale" },
              { href: "/app/sites", label: "Mes sites" },
              { href: "/app/boutique", label: "Boutiques" },
              { href: "/app/messages", label: "Messages reçus" },
              { href: "/app/generations", label: "Historique des générations" },
              { href: "/app/consommation", label: "Consommation IA" },
              { href: "/app/equipe", label: "Équipe" },
              { href: "/app/abonnement", label: "Abonnement et factures" },
              { href: "/app/parametres", label: "Paramètres" },
            ]}
          />
        </nav>
        <div className="mt-auto flex flex-col gap-1 border-t border-line pt-4">
          <PushToggle compact />
          {isStaff(user) && (
            <Link href="/admin" className="rounded-lg px-3 py-2 text-sm font-semibold text-indigo hover:bg-indigo-soft">
              Administration
            </Link>
          )}
          <p className="truncate px-3 text-sm text-muted">{user.email}</p>
          <LogoutButton />
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-5 py-8 md:px-10">
        <div className="mx-auto flex max-w-5xl flex-col gap-6">
          {simulated.length > 0 && (
            <Alert tone="warning">
              <strong>Mode démonstration :</strong> {simulated.join(" ; ")}. Voir la documentation pour brancher les vrais services.
            </Alert>
          )}
          {!user.emailVerifiedAt && (
            <Alert tone="info">
              Confirmez votre adresse e-mail pour pouvoir publier : le lien vous a été envoyé. <Link href="/app/parametres" className="font-semibold underline">Renvoyer le lien</Link>
            </Alert>
          )}
          {children}
        </div>
      </main>
    </div>
  );
}
