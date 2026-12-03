import { notFound } from "next/navigation";
import { cache } from "react";
import { HttpError } from "@/lib/http";
import { requireProject } from "@/server/auth/guard";
import { getRepo } from "@/server/db";
import { appContext } from "@/server/context";
import { siteBaseUrl } from "@/server/services/seo";
import { getStoreForUser } from "@/server/services/store";

/** Contexte des pages boutique : site, droits, réglages, adresse publique. Mis en cache pour la requête. */
export const boutiqueContext = cache(async (projectId: string) => {
  const { user } = await appContext(`/app/boutique/${projectId}`);
  try {
    const { project, membership } = await requireProject(projectId, user.id, "viewer");
    const repo = await getRepo();
    const [store, publication] = await Promise.all([getStoreForUser(user, project.id), repo.getPublication(project.id)]);
    const siteUrl = publication?.status === "live" ? siteBaseUrl({ subdomain: publication.subdomain }) : null;
    return { user, project, role: membership.role, readOnly: membership.role === "viewer", settings: store.settings, hasMetaCapiToken: store.hasMetaCapiToken, siteUrl, live: publication?.status === "live" };
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) notFound();
    throw error;
  }
});
