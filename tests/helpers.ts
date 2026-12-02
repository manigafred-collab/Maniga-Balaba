import { randomUUID } from "node:crypto";
import { resetRateLimits } from "@/lib/rate-limit";
import { setRepo, type Repository } from "@/server/db";
import type { User } from "@/server/db/types";
import { signup } from "@/server/services/accounts";
import { setAIClient } from "@/server/services/generation";

/** Installe un dépôt neuf pour le test : aucun état partagé entre tests. */
export async function useRepo(repo: Repository): Promise<Repository> {
  setRepo(repo);
  resetRateLimits();
  setAIClient(null);
  return repo;
}

export async function makeUser(repo: Repository, options: { verified?: boolean; email?: string } = {}): Promise<User & { workspaceId: string }> {
  const email = options.email ?? `${randomUUID().slice(0, 8)}@exemple.test`;
  const user = await signup({ email, password: "un-mot-de-passe-solide", name: "Testeur", ip: randomUUID() });
  if (options.verified !== false) await repo.updateUser(user.id, { emailVerifiedAt: new Date() });
  const workspace = (await repo.listWorkspacesForUser(user.id))[0];
  return { ...(await repo.getUserById(user.id))!, workspaceId: workspace.id };
}
