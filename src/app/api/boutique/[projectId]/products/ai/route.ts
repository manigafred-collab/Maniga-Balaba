import { NextResponse } from "next/server";
import { assertSameOrigin, handle, HttpError } from "@/lib/http";
import { requireUser } from "@/server/auth/guard";
import { MAX_UPLOAD_BYTES } from "@/server/services/assets";
import { draftFromLink, draftFromPhoto } from "@/server/services/product-ai";

export const maxDuration = 60;

/** Brouillon de fiche produit par l'IA : photo (formulaire multipart) ou lien fournisseur (JSON). */
export const POST = handle(async (request: Request, { params }: { params: Promise<{ projectId: string }> }) => {
  assertSameOrigin(request);
  const { projectId } = await params;
  const { user } = await requireUser();
  if ((request.headers.get("content-type") ?? "").includes("multipart/form-data")) {
    if (Number(request.headers.get("content-length") ?? 0) > MAX_UPLOAD_BYTES + 100_000) throw new HttpError(413, "Image trop lourde (5 Mo maximum).");
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "Aucune photo reçue.");
    const note = typeof form.get("note") === "string" ? String(form.get("note")).slice(0, 300) : "";
    return NextResponse.json({ draft: await draftFromPhoto(user, projectId, file, note) });
  }
  const body = (await request.json().catch(() => ({}))) as { link?: unknown };
  if (typeof body.link !== "string" || body.link.length > 2000) throw new HttpError(400, "Lien manquant.");
  return NextResponse.json({ draft: await draftFromLink(user, projectId, body.link) });
});
