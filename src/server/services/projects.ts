import { HttpError } from "@/lib/http";
import { safeParseSite, type SiteConfig } from "@/site/schema";
import { requireProject } from "@/server/auth/guard";
import { getRepo } from "@/server/db";
import type { ProjectVersion, User } from "@/server/db/types";
import { audit } from "./audit";
import { assertSiteWithinPlan, workspacePlan } from "./billing";

// Brouillons, versions et restauration. Rien n'est jamais écrasé sans trace :
// restaurer une version crée une nouvelle version, supprimer un projet est réversible.

export function validateSite(input: unknown): SiteConfig {
  const parsed = safeParseSite(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new HttpError(400, `Site invalide : ${issue.path.join(".")} — ${issue.message}`);
  }
  return parsed.data;
}

export async function saveDraft(user: User, projectId: string, input: unknown, expectedUpdatedAt?: string) {
  const { project } = await requireProject(projectId, user.id, "editor");
  const site = validateSite(input);
  await assertSiteWithinPlan(project.workspaceId, site);
  const repo = await getRepo();
  const updated = await repo.updateProjectConfig(project.id, site, expectedUpdatedAt ? new Date(expectedUpdatedAt) : undefined);
  if (!updated) {
    throw new HttpError(409, "Ce site a été modifié ailleurs (autre onglet ou autre personne). Rechargez la page pour récupérer la dernière version ; vos modifications locales restent dans l'historique d'annulation.");
  }
  return updated;
}

export async function saveVersion(user: User, projectId: string, label: string, source: ProjectVersion["source"] = "manual") {
  const { project } = await requireProject(projectId, user.id, "editor");
  const repo = await getRepo();
  const version = await repo.createVersion({ projectId: project.id, config: project.config, label: label.trim().slice(0, 80) || "Version enregistrée", source, createdBy: user.id });
  await audit({ action: "project.version_saved", targetType: "project", targetId: project.id, workspaceId: project.workspaceId, userId: user.id, meta: { version: version.number, source } });
  return version;
}

export async function listVersions(user: User, projectId: string) {
  const { project } = await requireProject(projectId, user.id, "viewer");
  const repo = await getRepo();
  const plan = await workspacePlan(project.workspaceId);
  const versions = await repo.listVersions(project.id);
  return { versions: versions.slice(0, plan.limits.versionsKept), keptByPlan: plan.limits.versionsKept, total: versions.length };
}

export async function getVersionConfig(user: User, projectId: string, versionId: string) {
  const { project } = await requireProject(projectId, user.id, "viewer");
  const repo = await getRepo();
  const version = await repo.getVersion(versionId);
  if (!version || version.projectId !== project.id) throw new HttpError(404, "Version introuvable.");
  return version;
}

/** Restaure une version : le brouillon actuel est d'abord sauvegardé, puis remplacé. */
export async function restoreVersion(user: User, projectId: string, versionId: string) {
  const { project } = await requireProject(projectId, user.id, "editor");
  const repo = await getRepo();
  const version = await repo.getVersion(versionId);
  if (!version || version.projectId !== project.id) throw new HttpError(404, "Version introuvable.");
  await repo.createVersion({ projectId: project.id, config: project.config, label: "Avant restauration", source: "manual", createdBy: user.id });
  const updated = await repo.updateProjectConfig(project.id, version.config);
  await repo.createVersion({ projectId: project.id, config: version.config, label: `Restauration de la version ${version.number}`, source: "restore", createdBy: user.id });
  await audit({ action: "project.version_restored", targetType: "project", targetId: project.id, workspaceId: project.workspaceId, userId: user.id, meta: { version: version.number } });
  return updated;
}

export async function renameProject(user: User, projectId: string, name: string) {
  const { project } = await requireProject(projectId, user.id, "editor");
  const repo = await getRepo();
  await repo.renameProject(project.id, name.trim().slice(0, 80) || project.name);
}

/** Suppression douce, avec confirmation explicite ; le site publié est d'abord dépublié. */
export async function deleteProject(user: User, projectId: string, confirmName: string) {
  const { project } = await requireProject(projectId, user.id, "owner");
  if (confirmName.trim() !== project.name) throw new HttpError(400, "Pour confirmer, saisissez exactement le nom du site.");
  const repo = await getRepo();
  const publication = await repo.getPublication(project.id);
  if (publication?.status === "live") await repo.setPublicationStatus(project.id, "unpublished");
  await repo.softDeleteProject(project.id);
  await audit({ action: "project.deleted", targetType: "project", targetId: project.id, workspaceId: project.workspaceId, userId: user.id });
}
