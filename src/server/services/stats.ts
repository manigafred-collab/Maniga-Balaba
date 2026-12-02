import type { GenerationJob } from "@/server/db/types";

// Indicateurs du moteur Express : médiane (P50), P95, taux de réussite, coût moyen.

export function percentile(values: number[], p: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.min(sorted.length - 1, Math.max(0, rank))];
}

export interface GenerationStats {
  total: number;
  succeeded: number;
  failed: number;
  successRate: number | null;
  firstPreviewP50: number | null;
  firstPreviewP95: number | null;
  completeP50: number | null;
  completeP95: number | null;
  under120s: number | null;
  simulatedShare: number | null;
  avgCostUsd: number | null;
}

export function generationStats(jobs: GenerationJob[]): GenerationStats {
  const express = jobs.filter((j) => j.kind === "express" && j.status !== "running");
  const ok = express.filter((j) => j.status === "succeeded" && j.metrics);
  const first = ok.map((j) => j.metrics?.firstPreviewMs).filter((v): v is number => typeof v === "number");
  const complete = ok.map((j) => j.metrics?.completeMs).filter((v): v is number => typeof v === "number");
  const costs = ok.map((j) => j.metrics?.costUsd).filter((v): v is number => typeof v === "number");
  return {
    total: express.length,
    succeeded: ok.length,
    failed: express.length - ok.length,
    successRate: express.length ? ok.length / express.length : null,
    firstPreviewP50: percentile(first, 50),
    firstPreviewP95: percentile(first, 95),
    completeP50: percentile(complete, 50),
    completeP95: percentile(complete, 95),
    under120s: complete.length ? complete.filter((ms) => ms < 120_000).length / complete.length : null,
    simulatedShare: ok.length ? ok.filter((j) => j.metrics?.simulated).length / ok.length : null,
    avgCostUsd: costs.length ? costs.reduce((a, b) => a + b, 0) / costs.length : null,
  };
}
