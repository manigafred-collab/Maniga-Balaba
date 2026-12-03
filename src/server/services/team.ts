import { PLATFORM } from "@/config/platform";
import { HttpError } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { hashToken, newToken } from "@/server/auth/crypto";
import { requireMembership } from "@/server/auth/guard";
import { sendMail } from "@/server/auth/mailer";
import { getRepo } from "@/server/db";
import type { MemberRole, User } from "@/server/db/types";
import { audit } from "./audit";
import { workspacePlan } from "./billing";

// Équipe d'un espace de travail : invitations par lien (valable 7 jours),
// rôles (éditeur, lecteur), retrait. Seul le propriétaire gère l'équipe.

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const INVITE_DAYS = 7;

export async function teamOverview(user: User, workspaceId: string) {
  const membership = await requireMembership(workspaceId, user.id, "viewer");
  const repo = await getRepo();
  const [members, invitations, plan] = await Promise.all([
    repo.listMembers(workspaceId),
    membership.role === "owner" ? repo.listInvitations(workspaceId) : Promise.resolve([]),
    workspacePlan(workspaceId),
  ]);
  return {
    role: membership.role,
    members,
    invitations: invitations.map(({ tokenHash: _t, ...i }) => i),
    limit: plan.limits.members,
    planName: plan.name,
  };
}

export async function inviteMember(user: User, workspaceId: string, input: { email: string; role: string }) {
  await requireMembership(workspaceId, user.id, "owner");
  enforceRateLimit(`invite:${user.id}`, 20, 3_600_000);
  const email = input.email.trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 120) throw new HttpError(400, "Adresse e-mail invalide.");
  const role = input.role === "viewer" ? "viewer" : input.role === "editor" ? "editor" : null;
  if (!role) throw new HttpError(400, "Rôle invalide.");
  const repo = await getRepo();
  const [members, invitations, plan] = await Promise.all([repo.listMembers(workspaceId), repo.listInvitations(workspaceId), workspacePlan(workspaceId)]);
  if (members.some((m) => m.email === email)) throw new HttpError(409, "Cette personne fait déjà partie de l'équipe.");
  const pending = invitations.filter((i) => i.email !== email);
  if (members.length + pending.length + 1 > plan.limits.members) {
    throw new HttpError(402, `L'offre ${plan.name} permet ${plan.limits.members} membre${plan.limits.members > 1 ? "s" : ""} (vous compris). Passez à l'offre supérieure pour agrandir l'équipe.`);
  }
  // Une nouvelle invitation remplace la précédente pour la même adresse.
  for (const old of invitations.filter((i) => i.email === email)) await repo.deleteInvitation(old.id);
  const token = newToken();
  const invitation = await repo.createInvitation({ workspaceId, email, role, tokenHash: hashToken(token), invitedBy: user.id, expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000) });
  const link = `${PLATFORM.url}/invitation?jeton=${token}`;
  const mail = await sendMail({
    to: email,
    subject: `${user.name} vous invite sur ${PLATFORM.name}`,
    text: `Bonjour,\n\n${user.name} vous invite à rejoindre son espace sur ${PLATFORM.name} (${role === "editor" ? "modification des sites et de la boutique" : "consultation"}).\n\nAccepter l'invitation : ${link}\n\nCe lien expire dans ${INVITE_DAYS} jours. Créez votre compte avec cette adresse e-mail (${email}) si vous n'en avez pas encore.`,
  }).catch(() => ({ delivered: false }));
  await audit({ action: "team.invited", targetType: "workspace", targetId: workspaceId, workspaceId, userId: user.id, meta: { email, role } });
  // Le lien est rendu une seule fois, pour pouvoir le transmettre soi-même (WhatsApp…).
  return { invitation: { id: invitation.id, email, role, expiresAt: invitation.expiresAt }, link, emailed: mail.delivered };
}

export async function revokeInvitation(user: User, workspaceId: string, invitationId: string) {
  await requireMembership(workspaceId, user.id, "owner");
  const repo = await getRepo();
  const found = (await repo.listInvitations(workspaceId)).find((i) => i.id === invitationId);
  if (!found) throw new HttpError(404, "Invitation introuvable.");
  await repo.deleteInvitation(found.id);
}

/** Invitation lisible avant acceptation (nom de l'espace, rôle), sans la consommer. */
export async function describeInvitation(token: string) {
  const repo = await getRepo();
  const invitation = token.length <= 100 ? await repo.getInvitationByTokenHash(hashToken(token)) : null;
  if (!invitation || invitation.acceptedAt || invitation.expiresAt < new Date()) return null;
  const inviter = invitation.invitedBy ? await repo.getUserById(invitation.invitedBy) : null;
  const workspace = inviter ? (await repo.listWorkspacesForUser(inviter.id)).find((w) => w.id === invitation.workspaceId) : null;
  return { email: invitation.email, role: invitation.role, inviterName: inviter?.name ?? "", workspaceName: workspace?.name ?? "" };
}

export async function acceptInvitation(user: User, token: string) {
  enforceRateLimit(`accept:${user.id}`, 20, 3_600_000);
  const repo = await getRepo();
  const invitation = token.length <= 100 ? await repo.getInvitationByTokenHash(hashToken(token)) : null;
  if (!invitation || invitation.acceptedAt || invitation.expiresAt < new Date()) throw new HttpError(410, "Cette invitation n'est plus valable. Demandez-en une nouvelle.");
  // Le lien a été envoyé à une adresse précise : il ne vaut que pour elle.
  if (invitation.email !== user.email.toLowerCase()) {
    throw new HttpError(403, `Cette invitation est destinée à ${invitation.email}. Connectez-vous avec cette adresse.`);
  }
  if (!user.emailVerifiedAt) throw new HttpError(403, "Confirmez d'abord votre adresse e-mail (lien reçu à l'inscription).");
  const existing = await repo.getMembership(invitation.workspaceId, user.id);
  const accepted = await repo.acceptInvitation(invitation.id);
  if (!accepted) throw new HttpError(410, "Cette invitation n'est plus valable.");
  if (!existing) await repo.setMember(invitation.workspaceId, user.id, invitation.role);
  await audit({ action: "team.joined", targetType: "workspace", targetId: invitation.workspaceId, workspaceId: invitation.workspaceId, userId: user.id, meta: { role: invitation.role } });
  return { workspaceId: invitation.workspaceId };
}

export async function changeMemberRole(user: User, workspaceId: string, memberId: string, role: MemberRole) {
  await requireMembership(workspaceId, user.id, "owner");
  if (role === "owner") throw new HttpError(400, "Le transfert de propriété n'est pas encore disponible.");
  if (memberId === user.id) throw new HttpError(400, "Vous ne pouvez pas changer votre propre rôle.");
  const repo = await getRepo();
  const target = await repo.getMembership(workspaceId, memberId);
  if (!target) throw new HttpError(404, "Membre introuvable.");
  if (target.role === "owner") throw new HttpError(400, "Le rôle du propriétaire ne peut pas être modifié.");
  await repo.setMember(workspaceId, memberId, role);
  await audit({ action: "team.role_changed", targetType: "workspace", targetId: workspaceId, workspaceId, userId: user.id, meta: { member: memberId, role } });
}

/** Retire un membre (propriétaire) ou quitte l'espace (soi-même, sauf propriétaire). */
export async function removeMember(user: User, workspaceId: string, memberId: string) {
  const self = memberId === user.id;
  const me = await requireMembership(workspaceId, user.id, self ? "viewer" : "owner");
  if (self && me.role === "owner") throw new HttpError(400, "Le propriétaire ne peut pas quitter son propre espace.");
  const repo = await getRepo();
  const target = await repo.getMembership(workspaceId, memberId);
  if (!target) throw new HttpError(404, "Membre introuvable.");
  if (target.role === "owner") throw new HttpError(400, "Le propriétaire ne peut pas être retiré.");
  await repo.removeMember(workspaceId, memberId);
  await audit({ action: self ? "team.left" : "team.removed", targetType: "workspace", targetId: workspaceId, workspaceId, userId: user.id, meta: { member: memberId } });
}
