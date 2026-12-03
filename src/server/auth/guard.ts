import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { HttpError } from "@/lib/http";
import { getRepo } from "@/server/db";
import type { Membership, MemberRole, Project, Session, User } from "@/server/db/types";
import { currentSession } from "./session";

// Contrôles d'autorisation côté serveur. Un projet d'un autre client répond
// « introuvable » (404) plutôt que « interdit » : on ne révèle pas son existence.

const RANK: Record<MemberRole, number> = { viewer: 1, editor: 2, owner: 3 };

export async function requireUser(): Promise<{ user: User; session: Session }> {
  const current = await currentSession();
  if (!current) throw new HttpError(401, "Connectez-vous pour continuer.");
  return current;
}

/** Pour les pages : redirige vers la connexion au lieu de lever une erreur. */
export async function userOrRedirect(next: string): Promise<{ user: User; session: Session }> {
  const current = await currentSession();
  if (!current) redirect(`/connexion?suite=${encodeURIComponent(next)}`);
  return current;
}

export async function requireMembership(workspaceId: string, userId: string, min: MemberRole): Promise<Membership> {
  const repo = await getRepo();
  const membership = await repo.getMembership(workspaceId, userId);
  if (!membership) throw new HttpError(404, "Introuvable.");
  if (RANK[membership.role] < RANK[min]) throw new HttpError(403, "Vos droits ne permettent pas cette action.");
  return membership;
}

export async function requireProject(projectId: string, userId: string, min: MemberRole): Promise<{ project: Project; membership: Membership }> {
  const repo = await getRepo();
  const project = /^[0-9a-f-]{36}$/i.test(projectId) ? await repo.getProject(projectId) : null;
  if (!project) throw new HttpError(404, "Projet introuvable.");
  const membership = await requireMembership(project.workspaceId, userId, min).catch((error) => {
    if (error instanceof HttpError && error.status === 404) throw new HttpError(404, "Projet introuvable.");
    throw error;
  });
  return { project, membership };
}

export const WORKSPACE_COOKIE = "batik_ws";

/** Espace de travail courant : celui choisi par l'utilisateur (cookie), sinon le premier dont il est membre. */
export async function primaryWorkspace(userId: string) {
  const repo = await getRepo();
  const workspaces = await repo.listWorkspacesForUser(userId);
  if (!workspaces.length) throw new HttpError(404, "Aucun espace de travail.");
  let preferred: string | undefined;
  try {
    preferred = (await cookies()).get(WORKSPACE_COOKIE)?.value;
  } catch {
    // Hors requête (tests, tâches) : pas de préférence.
  }
  return workspaces.find((w) => w.id === preferred) ?? workspaces[0];
}

export function isAdmin(user: User): boolean {
  return user.platformRole === "admin";
}

export function isStaff(user: User): boolean {
  return user.platformRole === "admin" || user.platformRole === "support";
}

export async function requireStaff(write = false): Promise<User> {
  const { user } = await requireUser();
  if (write ? !isAdmin(user) : !isStaff(user)) throw new HttpError(404, "Introuvable.");
  return user;
}
