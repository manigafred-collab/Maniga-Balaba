import { getRepo } from "@/server/db";

export async function audit(entry: {
  action: string;
  targetType: string;
  targetId: string;
  workspaceId?: string | null;
  userId?: string | null;
  meta?: Record<string, unknown>;
  ip?: string;
}): Promise<void> {
  try {
    const repo = await getRepo();
    await repo.audit({
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId,
      workspaceId: entry.workspaceId ?? null,
      userId: entry.userId ?? null,
      meta: entry.meta ?? {},
      ip: entry.ip ?? "",
    });
  } catch (error) {
    // Le journal ne doit jamais faire échouer l'action elle-même.
    console.error("[audit] échec d'écriture", error);
  }
}
