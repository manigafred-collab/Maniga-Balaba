import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Studio } from "@/components/studio/Studio";
import { PLATFORM } from "@/config/platform";
import { HttpError } from "@/lib/http";
import { requireProject } from "@/server/auth/guard";
import { appContext } from "@/server/context";
import { getRepo } from "@/server/db";
import { ensureMonthlyGrant, workspacePlan } from "@/server/services/billing";
import { aiClient } from "@/server/services/generation";
import { publicCatalog } from "@/server/services/store";

export const metadata: Metadata = { title: `Atelier · ${PLATFORM.name}`, robots: { index: false } };

export default async function AtelierPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await appContext(`/app/atelier/${id}`);
  const access = await requireProject(id, user.id, "viewer").catch((error) => {
    if (error instanceof HttpError && error.status === 404) notFound();
    throw error;
  });
  const { project, membership } = access;
  const repo = await getRepo();
  await ensureMonthlyGrant(project.workspaceId);
  const [publication, plan, balance, catalog] = await Promise.all([repo.getPublication(project.id), workspacePlan(project.workspaceId), repo.creditBalance(project.workspaceId), publicCatalog(project.id)]);
  const rootDomain = PLATFORM.rootDomain;

  return (
    <Studio
      project={{ id: project.id, name: project.name, config: project.config, updatedAt: project.updatedAt.toISOString() }}
      readOnly={membership.role === "viewer"}
      publication={
        publication
          ? { subdomain: publication.subdomain, status: publication.status, versionId: publication.versionId, publishedAt: publication.publishedAt.toISOString(), updatedAt: publication.updatedAt.toISOString() }
          : null
      }
      limits={{ planName: plan.name, pagesPerSite: plan.limits.pagesPerSite, customDomains: plan.limits.customDomains, removeBadge: plan.limits.removeBadge, versionsKept: plan.limits.versionsKept }}
      credits={balance}
      simulatedAI={aiClient().isSimulated}
      emailVerified={!!user.emailVerifiedAt}
      rootDomain={rootDomain}
      localSites={!process.env.NEXT_PUBLIC_ROOT_DOMAIN || rootDomain.startsWith("localhost")}
      appHost={PLATFORM.url.replace(/^https?:\/\//, "").replace(/\/$/, "")}
      catalog={catalog}
    />
  );
}
