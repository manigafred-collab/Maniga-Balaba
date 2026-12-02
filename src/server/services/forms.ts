import { z } from "zod";
import { HttpError } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { sendMail } from "@/server/auth/mailer";
import { getRepo } from "@/server/db";
import { PLATFORM } from "@/config/platform";

// Formulaires de contact des sites publiés : enregistrés et transmis au propriétaire.

const submissionSchema = z.object({
  name: z.string().trim().min(1).max(80),
  reply: z.string().trim().min(3).max(120),
  message: z.string().trim().min(2).max(2000),
  website: z.string().max(0).optional(),
});

export async function receiveSubmission(projectId: string, form: FormData, ip: string): Promise<void> {
  enforceRateLimit(`form:${ip}`, 5, 10 * 60_000);
  const parsed = submissionSchema.safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) throw new HttpError(400, "Formulaire incomplet.");
  const repo = await getRepo();
  const project = await repo.getProject(projectId);
  const publication = project ? await repo.getPublication(project.id) : null;
  if (!project || publication?.status !== "live") throw new HttpError(404, "Site introuvable.");

  await repo.createSubmission({ projectId, name: parsed.data.name, reply: parsed.data.reply, message: parsed.data.message });
  const owner = await repo.getUserById(project.createdBy);
  if (owner) {
    await sendMail({
      to: owner.email,
      subject: `Nouveau message sur ${project.name}`,
      text: `De : ${parsed.data.name} (${parsed.data.reply})\n\n${parsed.data.message}\n\n—\nMessages reçus : ${PLATFORM.url}/app/messages?site=${project.id}`,
    }).catch(() => {});
  }
}
