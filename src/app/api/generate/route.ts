import { z } from "zod";
import { SECTOR_IDS } from "@/site/constants";
import { isSafeImageSrc } from "@/site/schema";
import { assertSameOrigin, handle, HttpError, parseJson } from "@/lib/http";
import { primaryWorkspace, requireUser } from "@/server/auth/guard";
import { generateSite } from "@/server/services/generation";

export const maxDuration = 150;

const schema = z.object({
  prompt: z.string().trim().min(10, "Décrivez votre activité en une ou deux phrases (10 caractères au moins).").max(4000),
  sector: z.enum(SECTOR_IDS).optional(),
  name: z.string().trim().max(80).optional(),
  style: z.enum(["minimal", "premium"]).optional(),
  // Logo envoyé au préalable : stockage local (/uploads/…) ou Supabase (https://…).
  logo: z.object({ src: z.string().max(500).refine(isSafeImageSrc, "Adresse d'image invalide"), alt: z.string().max(200) }).optional(),
});

/**
 * Génération Express en flux (Server-Sent Events) : l'interface affiche chaque
 * étape et chaque version intermédiaire du site au fur et à mesure.
 */
export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const { user } = await requireUser();
  const input = await parseJson(request, schema, 20_000);
  const workspace = await primaryWorkspace(user.id);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true;
      const send = (data: unknown) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        } catch {
          open = false;
        }
      };
      try {
        await generateSite(user, workspace.id, input, send);
      } catch (error) {
        const status = error instanceof HttpError ? error.status : 500;
        const message = error instanceof HttpError ? error.message : "La génération a échoué.";
        send({ type: "error", status, message });
      } finally {
        open = false;
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      "x-accel-buffering": "no",
    },
  });
});
