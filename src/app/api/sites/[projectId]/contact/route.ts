import { NextResponse } from "next/server";
import { clientIp, HttpError } from "@/lib/http";
import { receiveSubmission } from "@/server/services/forms";

/**
 * Formulaire de contact d'un site publié. Fonctionne sans JavaScript : la page
 * d'origine est rechargée avec un indicateur de succès ou d'erreur.
 */
export async function POST(request: Request, { params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const referer = request.headers.get("referer");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
  const proto = request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol.replace(":", "");
  const back = (status: "envoye" | "erreur") => {
    // Retour sur la page du site (même hôte uniquement), sinon sur son accueil.
    let target = new URL("/", `${proto}://${host}`);
    try {
      if (referer) {
        const url = new URL(referer);
        if (url.host === host) target = url;
      }
    } catch {
      // adresse d'origine illisible : accueil du site
    }
    target.searchParams.set("formulaire", status);
    return NextResponse.redirect(target.toString(), 303);
  };
  try {
    await receiveSubmission(projectId, await request.formData(), clientIp(request));
    return back("envoye");
  } catch (error) {
    if (!(error instanceof HttpError)) console.error("[formulaire] erreur", error);
    return back("erreur");
  }
}
