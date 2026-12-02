import { createMemoryRepository } from "./memory";
import type { Repository } from "./repo";

// Choix du stockage : PostgreSQL si DATABASE_URL est défini, sinon mémoire
// (développement, démonstration, tests). Une seule instance par processus.

const globalRef = globalThis as unknown as { __batikRepo?: Repository };

export async function getRepo(): Promise<Repository> {
  if (globalRef.__batikRepo) return globalRef.__batikRepo;
  const url = process.env.DATABASE_URL;
  if (url) {
    const { createPostgresRepository } = await import("./postgres");
    globalRef.__batikRepo = createPostgresRepository(url);
  } else {
    globalRef.__batikRepo = createMemoryRepository();
  }
  return globalRef.__batikRepo;
}

/** Remplace le dépôt (tests). */
export function setRepo(repo: Repository): void {
  globalRef.__batikRepo = repo;
}

export function isSimulatedStorage(): boolean {
  return !process.env.DATABASE_URL;
}

export type { Repository } from "./repo";
export * from "./types";
