import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, handle, HttpError, parseJson } from "@/lib/http";
import { requireStaff } from "@/server/auth/guard";
import { getRepo } from "@/server/db";
import { audit } from "@/server/services/audit";

const schema = z.object({
  disabled: z.boolean().optional(),
  platformRole: z.enum(["user", "support", "admin"]).optional(),
  /** Confirmation manuelle de l'adresse (tant que l'envoi d'e-mails n'est pas configuré). */
  confirmEmail: z.literal(true).optional(),
});

/** Suspension, changement de rôle ou confirmation manuelle de l'e-mail (administrateurs uniquement). */
export const PATCH = handle(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  assertSameOrigin(request);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, "Introuvable.");
  const admin = await requireStaff(true);
  if (id === admin.id) throw new HttpError(400, "Vous ne pouvez pas modifier votre propre compte ici.");
  const { confirmEmail, ...patch } = await parseJson(request, schema);
  const repo = await getRepo();
  await repo.updateUser(id, { ...patch, ...(confirmEmail ? { emailVerifiedAt: new Date() } : {}) });
  if (patch.disabled) await repo.deleteUserSessions(id);
  await audit({ action: "admin.user_updated", targetType: "user", targetId: id, userId: admin.id, meta: { ...patch, confirmEmail: !!confirmEmail } });
  return NextResponse.json({ ok: true });
});
