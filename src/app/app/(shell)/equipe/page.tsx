import type { Metadata } from "next";
import { TeamManager } from "@/components/team/Team";
import { appContext } from "@/server/context";
import { teamOverview } from "@/server/services/team";

export const metadata: Metadata = { title: "Équipe" };

export default async function TeamPage() {
  const { user, workspace } = await appContext("/app/equipe");
  const team = await teamOverview(user, workspace.id);
  return (
    <>
      <div>
        <h1 className="font-display text-4xl font-semibold tracking-tight">Équipe</h1>
        <p className="text-muted">Espace « {workspace.name} » : invitez des personnes pour gérer vos sites, vos produits et vos commandes avec vous.</p>
      </div>
      <TeamManager me={user.id} role={team.role} members={team.members} invitations={team.invitations} limit={team.limit} planName={team.planName} />
    </>
  );
}
