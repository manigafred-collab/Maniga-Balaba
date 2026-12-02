import { HttpError } from "./http";

// Limitation de débit à fenêtre glissante, en mémoire. Suffisante pour une seule
// instance ; avec plusieurs instances, la remplacer par un stockage partagé (Redis).

const buckets = new Map<string, number[]>();
let lastSweep = Date.now();

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  if (now - lastSweep > 60_000) {
    for (const [k, hits] of buckets) if (!hits.some((t) => now - t < 3_600_000)) buckets.delete(k);
    lastSweep = now;
  }
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  const allowed = hits.length < limit;
  if (allowed) hits.push(now);
  buckets.set(key, hits);
  return allowed;
}

export function enforceRateLimit(key: string, limit: number, windowMs: number): void {
  if (!rateLimit(key, limit, windowMs)) throw new HttpError(429, "Trop de tentatives. Patientez un peu avant de réessayer.");
}

export function resetRateLimits(): void {
  buckets.clear();
}
