import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card } from "@/components/ui";
import { appContext } from "@/server/context";
import { getRepo } from "@/server/db";
import { usageSummary } from "@/server/services/billing";
import { checklist, onboardingState } from "@/server/services/onboarding";

export const metadata: Metadata = { title: "Vue générale" };

export default async function OverviewPage() {
  const { user, workspace } = await appContext("/app");
  const repo = await getRepo();
  const [projects, usage, jobs] = await Promise.all([repo.listProjects(workspace.id), usageSummary(workspace.id), repo.listJobs({ workspaceId: workspace.id, limit: 5 })]);
  const publications = await Promise.all(projects.map((p) => repo.getPublication(p.id)));
  const live = publications.filter((p) => p?.status === "live").length;
  const fmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" });
  const steps = checklist(await onboardingState(user, workspace.id));
  const done = steps.filter((s) => s.done).length;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-semibold tracking-tight">Bonjour {user.name}</h1>
          <p className="text-muted">{workspace.name}</p>
        </div>
        <Link href="/app/nouveau" className="rounded-xl bg-indigo px-4 py-2.5 font-semibold text-white">Créer un site</Link>
      </div>

      {done < steps.length && (
        <Card className="flex flex-col gap-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Vos premiers pas</h2>
            <span className="text-sm text-muted">
              {done} / {steps.length} faits
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-ink/5" aria-hidden="true">
            <div className="h-full rounded-full bg-indigo" style={{ width: `${(done / steps.length) * 100}%` }} />
          </div>
          <ol className="flex flex-col gap-1">
            {steps.map((step) => (
              <li key={step.id}>
                {step.done ? (
                  <span className="flex items-center gap-2 text-muted line-through">
                    <span aria-hidden="true" className="flex size-5 items-center justify-center rounded-full bg-success text-xs text-white">✓</span>
                    {step.label}
                  </span>
                ) : (
                  <Link href={step.href} className="flex items-center gap-2 font-semibold text-indigo hover:underline">
                    <span aria-hidden="true" className="size-5 rounded-full border-2 border-indigo" />
                    {step.label}
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </Card>
      )}

      <section aria-label="Indicateurs" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Sites", `${projects.length} / ${usage.plan.limits.projects}`],
          ["En ligne", String(live)],
          ["Crédits disponibles", String(usage.balance)],
          ["Offre", usage.plan.name],
        ].map(([label, value]) => (
          <Card key={label} className="flex flex-col gap-1 p-5">
            <span className="text-sm text-muted">{label}</span>
            <span className="font-display text-3xl font-semibold">{value}</span>
          </Card>
        ))}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Vos sites</h2>
        {projects.length === 0 ? (
          <Card className="flex flex-col items-start gap-3 p-6">
            <p className="text-muted">Vous n&apos;avez pas encore de site. Décrivez votre activité et l&apos;IA prépare une première version.</p>
            <Link href="/app/nouveau" className="font-semibold text-indigo">Créer mon premier site</Link>
          </Card>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {projects.slice(0, 6).map((p, i) => (
              <li key={p.id}>
                <Link href={`/app/atelier/${p.id}`} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white p-5 hover:border-ink">
                  <span className="flex flex-col">
                    <span className="font-semibold">{p.name}</span>
                    <span className="text-sm text-muted">Modifié le {fmt.format(p.updatedAt)}</span>
                  </span>
                  {publications[i]?.status === "live" ? <Badge tone="success">En ligne</Badge> : <Badge>Brouillon</Badge>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Dernières générations</h2>
        {jobs.length === 0 ? (
          <p className="text-muted">Aucune génération pour l&apos;instant.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-white">
            {jobs.map((j) => (
              <li key={j.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                <span className="max-w-xl truncate">{j.kind === "express" ? "Génération" : "Modification IA"} · « {j.prompt} »</span>
                <span className="text-muted">
                  {j.status === "succeeded" ? (j.metrics?.completeMs ? `${(j.metrics.completeMs / 1000).toFixed(1)} s` : "réussie") : j.status === "failed" ? "échec" : "en cours"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
