import { cookies } from "next/headers";
import { getRepo } from "@/server/db";
import type { Session, User } from "@/server/db/types";
import { hashToken, newToken } from "./crypto";

export const SESSION_COOKIE = "batik_session";
const SESSION_DAYS = 30;

export async function startSession(userId: string, userAgent: string): Promise<void> {
  const repo = await getRepo();
  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await repo.createSession({ userId, tokenHash: hashToken(token), expiresAt, userAgent });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function currentSession(): Promise<{ user: User; session: Session } | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const repo = await getRepo();
  const session = await repo.getSessionByTokenHash(hashToken(token));
  if (!session) return null;
  if (session.expiresAt < new Date()) {
    await repo.deleteSession(session.id);
    return null;
  }
  const user = await repo.getUserById(session.userId);
  if (!user || user.disabled) return null;
  return { user, session };
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    const repo = await getRepo();
    const session = await repo.getSessionByTokenHash(hashToken(token));
    if (session) await repo.deleteSession(session.id);
  }
  store.delete(SESSION_COOKIE);
}
