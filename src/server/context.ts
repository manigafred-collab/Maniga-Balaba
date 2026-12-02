import { primaryWorkspace, userOrRedirect } from "@/server/auth/guard";
import { isSimulatedStorage } from "@/server/db";
import { aiClient } from "@/server/services/generation";

/** Contexte des pages de l'espace client : utilisateur connecté et espace de travail. */
export async function appContext(path: string) {
  const { user, session } = await userOrRedirect(path);
  const workspace = await primaryWorkspace(user.id);
  return { user, session, workspace };
}

/** Services simulés, affichés clairement dans l'interface. */
export function simulatedServices(): string[] {
  const list: string[] = [];
  if (isSimulatedStorage()) list.push("stockage en mémoire (les données disparaissent au redémarrage)");
  if (aiClient().isSimulated) list.push("IA simulée (textes des modèles, sans rédaction par un modèle de langage)");
  if (!process.env.RESEND_API_KEY) list.push("e-mails non envoyés (visibles dans le journal du serveur)");
  return list;
}
