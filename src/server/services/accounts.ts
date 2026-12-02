import { PLATFORM } from "@/config/platform";
import { HttpError } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { burnPasswordCheck, hashPassword, hashToken, newToken, passwordProblem, verifyPassword } from "@/server/auth/crypto";
import { sendMail } from "@/server/auth/mailer";
import { getRepo } from "@/server/db";
import type { User } from "@/server/db/types";
import { audit } from "./audit";
import { ensureMonthlyGrant } from "./billing";

// Comptes : inscription, connexion, vérification, réinitialisation, sécurité.
// Les messages ne révèlent jamais si une adresse e-mail existe.

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function sendVerification(user: User): Promise<void> {
  const repo = await getRepo();
  const token = newToken();
  await repo.createAuthToken({ userId: user.id, kind: "verify", tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 48 * 3_600_000) });
  await sendMail({
    to: user.email,
    subject: `Confirmez votre adresse e-mail · ${PLATFORM.name}`,
    text: `Bonjour ${user.name},\n\nConfirmez votre adresse pour pouvoir publier vos sites :\n${PLATFORM.url}/verifier?jeton=${token}\n\nCe lien expire dans 48 heures.`,
  });
}

export async function signup(input: { email: string; password: string; name: string; ip: string }): Promise<User> {
  enforceRateLimit(`signup:${input.ip}`, 10, 3_600_000);
  const email = input.email.trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 120) throw new HttpError(400, "Adresse e-mail invalide.");
  const problem = passwordProblem(input.password);
  if (problem) throw new HttpError(400, problem);
  const name = input.name.trim().slice(0, 80) || email.split("@")[0];

  const repo = await getRepo();
  let user: User;
  try {
    user = await repo.createUser({ email, name, passwordHash: await hashPassword(input.password) });
  } catch (error) {
    if (error instanceof Error && error.message === "EMAIL_TAKEN") {
      throw new HttpError(409, "Un compte existe déjà avec cette adresse. Connectez-vous ou réinitialisez votre mot de passe.");
    }
    throw error;
  }
  const workspace = await repo.createWorkspaceWithOwner(`Espace de ${name}`, user.id);
  await ensureMonthlyGrant(workspace.id);
  await sendVerification(user);
  await audit({ action: "account.signup", targetType: "user", targetId: user.id, userId: user.id, workspaceId: workspace.id, ip: input.ip });
  return user;
}

export async function login(input: { email: string; password: string; ip: string }): Promise<User> {
  const email = input.email.trim().toLowerCase();
  enforceRateLimit(`login:${input.ip}`, 20, 15 * 60_000);
  enforceRateLimit(`login:${email}`, 8, 15 * 60_000);
  const repo = await getRepo();
  const user = await repo.getUserByEmail(email);
  if (!user) {
    await burnPasswordCheck(input.password);
    throw new HttpError(401, "Adresse e-mail ou mot de passe incorrect.");
  }
  const ok = await verifyPassword(input.password, user.passwordHash);
  if (!ok || user.disabled) {
    await audit({ action: "account.login_failed", targetType: "user", targetId: user.id, userId: user.id, ip: input.ip });
    throw new HttpError(401, "Adresse e-mail ou mot de passe incorrect.");
  }
  await audit({ action: "account.login", targetType: "user", targetId: user.id, userId: user.id, ip: input.ip });
  await promoteIfBootstrapAdmin(user.id);
  return (await repo.getUserById(user.id)) ?? user;
}

export async function resendVerification(user: User): Promise<void> {
  enforceRateLimit(`verify-mail:${user.id}`, 3, 3_600_000);
  if (user.emailVerifiedAt) return;
  await sendVerification(user);
}

/** Adresses désignées comme administrateurs par la variable ADMIN_EMAILS (séparées par des virgules). */
export function bootstrapAdminEmails(env: NodeJS.ProcessEnv = process.env): Set<string> {
  return new Set((env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean));
}

/**
 * Premier administrateur sans accès à la base : le compte dont l'adresse figure
 * dans ADMIN_EMAILS devient administrateur, mais seulement une fois son adresse
 * CONFIRMÉE (quelqu'un qui s'inscrirait avec cette adresse sans y avoir accès ne
 * pourrait pas la confirmer).
 */
async function promoteIfBootstrapAdmin(userId: string): Promise<void> {
  const repo = await getRepo();
  const user = await repo.getUserById(userId);
  if (!user || !user.emailVerifiedAt || user.platformRole === "admin" || !bootstrapAdminEmails().has(user.email)) return;
  await repo.updateUser(user.id, { platformRole: "admin" });
  await audit({ action: "admin.bootstrap_promoted", targetType: "user", targetId: user.id, userId: user.id });
}

export async function verifyEmail(token: string): Promise<boolean> {
  const repo = await getRepo();
  const consumed = await repo.consumeAuthToken(hashToken(token), "verify");
  if (!consumed) return false;
  await repo.updateUser(consumed.userId, { emailVerifiedAt: new Date() });
  await audit({ action: "account.email_verified", targetType: "user", targetId: consumed.userId, userId: consumed.userId });
  await promoteIfBootstrapAdmin(consumed.userId);
  return true;
}

export async function requestPasswordReset(emailInput: string, ip: string): Promise<void> {
  enforceRateLimit(`reset:${ip}`, 10, 3_600_000);
  const repo = await getRepo();
  const user = await repo.getUserByEmail(emailInput);
  // Même réponse que l'adresse existe ou non.
  if (!user || user.disabled) return;
  enforceRateLimit(`reset:${user.id}`, 3, 3_600_000);
  const token = newToken();
  await repo.createAuthToken({ userId: user.id, kind: "reset", tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 3_600_000) });
  await sendMail({
    to: user.email,
    subject: `Réinitialisation de votre mot de passe · ${PLATFORM.name}`,
    text: `Bonjour ${user.name},\n\nPour choisir un nouveau mot de passe :\n${PLATFORM.url}/reinitialiser?jeton=${token}\n\nCe lien expire dans une heure. Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.`,
  });
}

export async function resetPassword(token: string, password: string, ip: string): Promise<void> {
  enforceRateLimit(`reset-use:${ip}`, 20, 3_600_000);
  const problem = passwordProblem(password);
  if (problem) throw new HttpError(400, problem);
  const repo = await getRepo();
  const consumed = await repo.consumeAuthToken(hashToken(token), "reset");
  if (!consumed) throw new HttpError(400, "Ce lien n'est plus valide. Demandez-en un nouveau.");
  await repo.updateUser(consumed.userId, { passwordHash: await hashPassword(password), emailVerifiedAt: new Date() });
  // Toutes les sessions ouvertes sont fermées.
  await repo.deleteUserSessions(consumed.userId);
  await audit({ action: "account.password_reset", targetType: "user", targetId: consumed.userId, userId: consumed.userId, ip });
}

export async function changePassword(user: User, sessionId: string, current: string, next: string): Promise<void> {
  enforceRateLimit(`change-pw:${user.id}`, 10, 3_600_000);
  if (!(await verifyPassword(current, user.passwordHash))) throw new HttpError(400, "Mot de passe actuel incorrect.");
  const problem = passwordProblem(next);
  if (problem) throw new HttpError(400, problem);
  const repo = await getRepo();
  await repo.updateUser(user.id, { passwordHash: await hashPassword(next) });
  const closed = await repo.deleteUserSessions(user.id, sessionId);
  await audit({ action: "account.password_changed", targetType: "user", targetId: user.id, userId: user.id, meta: { closedSessions: closed } });
}

export async function signOutOtherSessions(user: User, sessionId: string): Promise<number> {
  const repo = await getRepo();
  const closed = await repo.deleteUserSessions(user.id, sessionId);
  await audit({ action: "account.sessions_revoked", targetType: "user", targetId: user.id, userId: user.id, meta: { closed } });
  return closed;
}
