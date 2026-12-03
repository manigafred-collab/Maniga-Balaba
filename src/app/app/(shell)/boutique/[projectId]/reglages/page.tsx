import type { Metadata } from "next";
import { SettingsForm } from "@/components/boutique/SettingsForm";
import { boutiqueContext } from "@/server/boutique-context";
import { APPS_SCRIPT } from "@/server/integrations/sheets";
import { getRepo } from "@/server/db";

export const metadata: Metadata = { title: "Réglages de la boutique" };

export default async function StoreSettingsPage({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const { project, settings, readOnly, role, hasMetaCapiToken } = await boutiqueContext(projectId);
  const owner = await (await getRepo()).getUserById(project.createdBy);
  return (
    <SettingsForm
      projectId={project.id}
      initial={settings}
      parts={["general", "shipping", "form", "protection", "notifications", "pixels", "integrations"]}
      readOnly={readOnly}
      hasMetaCapiToken={hasMetaCapiToken}
      isOwner={role === "owner"}
      appsScript={APPS_SCRIPT}
      ownerEmail={owner?.email}
    />
  );
}
