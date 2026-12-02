import { NextResponse } from "next/server";
import { assertSameOrigin, handle, HttpError } from "@/lib/http";
import { primaryWorkspace, requireProject, requireUser } from "@/server/auth/guard";
import { MAX_UPLOAD_BYTES, uploadImage } from "@/server/services/assets";

export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const { user } = await requireUser();
  if (Number(request.headers.get("content-length") ?? 0) > MAX_UPLOAD_BYTES + 100_000) throw new HttpError(413, "Image trop lourde (5 Mo maximum).");
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Aucun fichier reçu.");
  const projectId = typeof form.get("projectId") === "string" ? String(form.get("projectId")) : "";
  const workspaceId = projectId
    ? (await requireProject(projectId, user.id, "editor")).project.workspaceId
    : (await primaryWorkspace(user.id)).id;
  const asset = await uploadImage(user, workspaceId, projectId || null, file);
  return NextResponse.json({ asset: { id: asset.id, url: asset.url, mime: asset.mime, size: asset.size } }, { status: 201 });
});
