import type { Metadata } from "next";
import { Generator } from "@/components/studio/Generator";
import { SECTOR_IDS } from "@/site/constants";
import { appContext } from "@/server/context";
import { aiClient } from "@/server/services/generation";
import { SECTORS } from "@/templates";

export const metadata: Metadata = { title: "Nouveau site" };

export default async function NewSitePage({ searchParams }: { searchParams: Promise<{ prompt?: string; secteur?: string }> }) {
  await appContext("/app/nouveau");
  const { prompt, secteur } = await searchParams;
  return (
    <>
      <div>
        <h1 className="font-display text-4xl font-semibold tracking-tight">Nouveau site</h1>
        <p className="text-muted">Décrivez votre activité : la mise en page s&apos;affiche en quelques secondes, puis les textes se complètent.</p>
      </div>
      <Generator
        sectors={SECTORS.map((s) => ({ id: s.id, label: s.label }))}
        initialPrompt={(prompt ?? "").slice(0, 4000)}
        initialSector={secteur && (SECTOR_IDS as readonly string[]).includes(secteur) ? secteur : ""}
        simulated={aiClient().isSimulated}
      />
    </>
  );
}
