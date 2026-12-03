import { z } from "zod";
import { PLATFORM } from "@/config/platform";
import { HttpError } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { openSecret, sealSecret } from "@/server/auth/secrets";
import { getRepo } from "@/server/db";
import type { User } from "@/server/db/types";
import { generateVapidKeys, isPushEndpoint, sendPush, type PushMessage, type VapidKeys } from "@/server/integrations/webpush";

// Notifications sur téléphone et ordinateur (espace client installé ou navigateur).
// Les clés VAPID sont créées par la plateforme au premier usage et gardées en base.

let cached: VapidKeys | null = null;

export async function vapidKeys(): Promise<VapidKeys> {
  if (cached) return cached;
  const repo = await getRepo();
  const sealed = await repo.platformSecret("vapid", () => sealSecret(JSON.stringify(generateVapidKeys())));
  const opened = openSecret(sealed);
  if (!opened) throw new HttpError(503, "Notifications indisponibles : clé de chiffrement modifiée.");
  cached = JSON.parse(opened) as VapidKeys;
  return cached;
}

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(1000),
  keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(8).max(100) }),
});

export async function subscribePush(user: User, raw: unknown, userAgent: string): Promise<void> {
  enforceRateLimit(`push-sub:${user.id}`, 20, 3_600_000);
  const parsed = subscriptionSchema.safeParse(raw);
  if (!parsed.success || !isPushEndpoint(parsed.data.endpoint)) throw new HttpError(400, "Abonnement aux notifications invalide.");
  const repo = await getRepo();
  await repo.savePushSubscription({ userId: user.id, endpoint: parsed.data.endpoint, p256dh: parsed.data.keys.p256dh, auth: parsed.data.keys.auth, userAgent: userAgent.slice(0, 200) });
}

export async function unsubscribePush(user: User, endpoint: string): Promise<void> {
  const repo = await getRepo();
  const mine = (await repo.listPushSubscriptions([user.id])).find((s) => s.endpoint === endpoint);
  if (mine) await repo.deletePushSubscription(endpoint);
}

async function deliver(userIds: string[], message: PushMessage): Promise<number> {
  if (!userIds.length) return 0;
  const repo = await getRepo();
  const subscriptions = await repo.listPushSubscriptions(userIds);
  if (!subscriptions.length) return 0;
  const keys = await vapidKeys();
  const subject = process.env.MAIL_FROM?.match(/<([^>]+)>/)?.[1] ? `mailto:${process.env.MAIL_FROM.match(/<([^>]+)>/)![1]}` : PLATFORM.url;
  const results = await Promise.all(subscriptions.map(async (s) => ({ s, r: await sendPush(s, message, keys, subject) })));
  for (const { s, r } of results) if (r === "gone") await repo.deletePushSubscription(s.endpoint);
  return results.filter((x) => x.r === "sent").length;
}

/** Prévient les membres qui gèrent la boutique (propriétaire et éditeurs). */
export async function notifyWorkspace(workspaceId: string, message: PushMessage): Promise<void> {
  try {
    const repo = await getRepo();
    const members = (await repo.listMembers(workspaceId)).filter((m) => m.role !== "viewer");
    await deliver(members.map((m) => m.userId), message);
  } catch (error) {
    console.error("[push] notification non envoyée", error instanceof Error ? error.message : error);
  }
}

export async function sendTestPush(user: User): Promise<number> {
  enforceRateLimit(`push-test:${user.id}`, 5, 600_000);
  const sent = await deliver([user.id], { title: `${PLATFORM.name} : notifications activées`, body: "Vous serez prévenu ici à chaque nouvelle commande.", url: "/app/boutique", tag: "test" });
  if (!sent) throw new HttpError(409, "Aucun appareil n'a reçu la notification. Réactivez les notifications sur cet appareil.");
  return sent;
}
