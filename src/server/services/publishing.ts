import { resolveTxt } from "node:dns/promises";
import { randomBytes } from "node:crypto";
import { PLATFORM, RESERVED_SUBDOMAINS } from "@/config/platform";
import { HttpError } from "@/lib/http";
import { findPage, type SiteConfig } from "@/site/schema";
import { requireProject } from "@/server/auth/guard";
import { getRepo } from "@/server/db";
import type { Domain, Publication, User } from "@/server/db/types";
import { audit } from "./audit";
import { assertDomainQuota, assertSiteWithinPlan } from "./billing";

// Publication : architecture multi-tenant à code partagé. Un site publié est une
// version figée servie par le même moteur de rendu, sous un sous-domaine de la
// plateforme ou un domaine personnel vérifié. Publier, mettre à jour et dépublier
// sont journalisés et réversibles (la version publiée reste dans l'historique).

const SUBDOMAIN = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;

export function subdomainProblem(value: string): string | null {
  if (!SUBDOMAIN.test(value)) return "3 à 40 caractères : lettres minuscules, chiffres et tirets (pas au début ni à la fin).";
  if (value.includes("--")) return "Pas de double tiret.";
  if (RESERVED_SUBDOMAINS.has(value)) return "Cette adresse est réservée.";
  return null;
}

export async function publish(user: User, projectId: string, subdomainInput: string, ip: string): Promise<Publication> {
  const { project } = await requireProject(projectId, user.id, "editor");
  if (!user.emailVerifiedAt) throw new HttpError(403, "Confirmez d'abord votre adresse e-mail (lien envoyé à l'inscription) pour publier.");
  const subdomain = subdomainInput.trim().toLowerCase();
  const problem = subdomainProblem(subdomain);
  if (problem) throw new HttpError(400, problem);
  await assertSiteWithinPlan(project.workspaceId, project.config);

  const repo = await getRepo();
  const version = await repo.createVersion({ projectId: project.id, config: project.config, label: "Version publiée", source: "publish", createdBy: user.id });
  try {
    const publication = await repo.upsertPublication({ projectId: project.id, workspaceId: project.workspaceId, subdomain, versionId: version.id, status: "live" });
    await audit({ action: "site.published", targetType: "project", targetId: project.id, workspaceId: project.workspaceId, userId: user.id, ip, meta: { subdomain, version: version.number } });
    return publication;
  } catch (error) {
    if (error instanceof Error && error.message === "SUBDOMAIN_TAKEN") throw new HttpError(409, "Cette adresse est déjà utilisée par un autre site.");
    await repo.setPublicationStatus(project.id, "failed", "Échec de publication").catch(() => {});
    throw error;
  }
}

export async function unpublish(user: User, projectId: string, ip: string): Promise<void> {
  const { project } = await requireProject(projectId, user.id, "editor");
  const repo = await getRepo();
  const publication = await repo.getPublication(project.id);
  if (!publication || publication.status !== "live") throw new HttpError(400, "Ce site n'est pas en ligne.");
  await repo.setPublicationStatus(project.id, "unpublished");
  await audit({ action: "site.unpublished", targetType: "project", targetId: project.id, workspaceId: project.workspaceId, userId: user.id, ip });
}

/** Republie une version antérieure (retour arrière d'une mise en ligne). */
export async function rollbackPublication(user: User, projectId: string, versionId: string, ip: string): Promise<void> {
  const { project } = await requireProject(projectId, user.id, "editor");
  const repo = await getRepo();
  const publication = await repo.getPublication(project.id);
  const version = await repo.getVersion(versionId);
  if (!publication) throw new HttpError(400, "Ce site n'a jamais été publié.");
  if (!version || version.projectId !== project.id) throw new HttpError(404, "Version introuvable.");
  await repo.upsertPublication({ projectId: project.id, workspaceId: project.workspaceId, subdomain: publication.subdomain, versionId: version.id, status: "live" });
  await audit({ action: "site.rolled_back", targetType: "project", targetId: project.id, workspaceId: project.workspaceId, userId: user.id, ip, meta: { version: version.number } });
}

export interface PublishedSite {
  projectId: string;
  site: SiteConfig;
  updatedAt: Date;
}

/** Site publié pour un sous-domaine ou un domaine personnel vérifié. */
export async function resolvePublishedSite(key: { subdomain?: string; hostname?: string }): Promise<PublishedSite | null> {
  const repo = await getRepo();
  let publication: Publication | null = null;
  if (key.subdomain) publication = await repo.getPublicationBySubdomain(key.subdomain);
  if (key.hostname) {
    const domain = await repo.getDomainByHostname(key.hostname);
    if (domain?.status === "verified") publication = await repo.getPublication(domain.projectId);
  }
  if (!publication || publication.status !== "live") return null;
  const version = await repo.getVersion(publication.versionId);
  if (!version) return null;
  return { projectId: publication.projectId, site: version.config, updatedAt: publication.updatedAt };
}

export function pageFor(site: SiteConfig, path: string[] | undefined) {
  return findPage(site, (path ?? []).join("/"));
}

// ---------------------------------------------------------------- domaines

const HOSTNAME = /^(?=.{4,253}$)(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/;

export function normalizeHostname(input: string): string {
  return input.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/\.$/, "");
}

export function hostnameProblem(hostname: string): string | null {
  if (!HOSTNAME.test(hostname)) return "Nom de domaine invalide (exemple : www.monsite.com).";
  // Une adresse IP n'est pas un nom de domaine : l'extension doit contenir des lettres.
  if (!/\.[a-z][a-z0-9-]*$/.test(hostname)) return "Nom de domaine invalide (exemple : www.monsite.com).";
  const root = PLATFORM.rootDomain.split(":")[0];
  if (hostname === root || hostname.endsWith(`.${root}`)) return "Utilisez l'adresse de la plateforme dans la section Publication.";
  return null;
}

export function verificationRecord(domain: Pick<Domain, "hostname" | "verificationToken">) {
  return { name: `_batik-verification.${domain.hostname}`, type: "TXT", value: `batik-verification=${domain.verificationToken}` };
}

export async function addDomain(user: User, projectId: string, input: string): Promise<Domain> {
  const { project } = await requireProject(projectId, user.id, "editor");
  const hostname = normalizeHostname(input);
  const problem = hostnameProblem(hostname);
  if (problem) throw new HttpError(400, problem);
  const repo = await getRepo();
  const existing = await repo.listDomains(project.id);
  await assertDomainQuota(project.workspaceId, existing.length);
  try {
    const domain = await repo.addDomain({ projectId: project.id, workspaceId: project.workspaceId, hostname, verificationToken: randomBytes(16).toString("hex") });
    await audit({ action: "domain.added", targetType: "domain", targetId: domain.id, workspaceId: project.workspaceId, userId: user.id, meta: { hostname } });
    return domain;
  } catch (error) {
    if (error instanceof Error && error.message === "DOMAIN_TAKEN") throw new HttpError(409, "Ce domaine est déjà relié à un site.");
    throw error;
  }
}

export type TxtResolver = (name: string) => Promise<string[][]>;

/** Vérifie l'enregistrement TXT. Le certificat HTTPS est ensuite délivré par l'hébergeur. */
export async function verifyDomain(user: User, projectId: string, domainId: string, resolver: TxtResolver = resolveTxt): Promise<Domain> {
  const { project } = await requireProject(projectId, user.id, "editor");
  const repo = await getRepo();
  const domain = await repo.getDomain(domainId);
  if (!domain || domain.projectId !== project.id) throw new HttpError(404, "Domaine introuvable.");
  const record = verificationRecord(domain);
  let found = false;
  try {
    const records = await resolver(record.name);
    found = records.some((chunks) => chunks.join("") === record.value);
  } catch {
    found = false;
  }
  const now = new Date();
  await repo.updateDomain(domain.id, { status: found ? "verified" : "pending", lastCheckedAt: now, verifiedAt: found ? now : null });
  if (found) await audit({ action: "domain.verified", targetType: "domain", targetId: domain.id, workspaceId: project.workspaceId, userId: user.id, meta: { hostname: domain.hostname } });
  return { ...domain, status: found ? "verified" : "pending", lastCheckedAt: now, verifiedAt: found ? now : null };
}

export async function removeDomain(user: User, projectId: string, domainId: string): Promise<void> {
  const { project } = await requireProject(projectId, user.id, "editor");
  const repo = await getRepo();
  const domain = await repo.getDomain(domainId);
  if (!domain || domain.projectId !== project.id) throw new HttpError(404, "Domaine introuvable.");
  await repo.deleteDomain(domain.id);
  await audit({ action: "domain.removed", targetType: "domain", targetId: domain.id, workspaceId: project.workspaceId, userId: user.id, meta: { hostname: domain.hostname } });
}
