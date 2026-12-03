import { PLATFORM } from "@/config/platform";
import { sendMail } from "@/server/auth/mailer";
import { getRepo } from "@/server/db";
import type { User } from "@/server/db/types";

// Démarrage guidé : liste des premiers pas dans l'espace client, et au plus
// trois conseils par e-mail pendant les premiers jours, chacun envoyé une seule
// fois (l'envoi est noté avant de partir : un second passage n'envoie rien).

export interface OnboardingState {
  emailVerified: boolean;
  hasSite: boolean;
  published: boolean;
  hasProduct: boolean;
  hasOrder: boolean;
  firstProjectId: string | null;
  firstProjectCreatedAt: Date | null;
}

export async function onboardingState(user: User, workspaceId: string): Promise<OnboardingState> {
  const repo = await getRepo();
  const projects = await repo.listProjects(workspaceId);
  const first = projects.at(-1) ?? null;
  let published = false;
  let hasProduct = false;
  let hasOrder = false;
  for (const p of projects.slice(0, 10)) {
    if (!published) published = (await repo.getPublication(p.id))?.status === "live";
    if (!hasProduct) hasProduct = (await repo.listProducts(p.id)).length > 0;
    if (!hasOrder) hasOrder = (await repo.listOrders(p.id, { limit: 1, offset: 0 })).total > 0;
  }
  return { emailVerified: Boolean(user.emailVerifiedAt), hasSite: projects.length > 0, published, hasProduct, hasOrder, firstProjectId: first?.id ?? null, firstProjectCreatedAt: first?.createdAt ?? null };
}

export function checklist(state: OnboardingState) {
  const shop = state.firstProjectId ? `/app/boutique/${state.firstProjectId}` : "/app/boutique";
  return [
    { id: "email", label: "Confirmer votre adresse e-mail", done: state.emailVerified, href: "/app/parametres" },
    { id: "site", label: "Créer votre site avec l'IA", done: state.hasSite, href: "/app/nouveau" },
    { id: "publish", label: "Publier votre site", done: state.published, href: state.firstProjectId ? `/app/atelier/${state.firstProjectId}` : "/app/nouveau" },
    { id: "product", label: "Ajouter vos produits (si vous vendez en ligne)", done: state.hasProduct, href: `${shop}/produits` },
    { id: "order", label: "Recevoir votre première commande", done: state.hasOrder, href: `${shop}/commandes` },
  ];
}

const DAY = 86_400_000;

interface Tip {
  kind: string;
  subject: string;
  text: (user: User, state: OnboardingState) => string;
  due: (user: User, state: OnboardingState, now: number) => boolean;
}

const footer = `\n\n—\nPour ne plus recevoir ces conseils : ${PLATFORM.url}/app/parametres`;

const TIPS: Tip[] = [
  {
    kind: "tip-site",
    subject: `Votre site vous attend sur ${PLATFORM.name}`,
    due: (u, s, now) => !s.hasSite && now - +u.createdAt > DAY,
    text: (u) => `Bonjour ${u.name},\n\nDécrivez votre activité en quelques phrases : l'IA prépare votre site complet, que vous modifiez ensuite comme vous voulez.\n\nCréer mon site : ${PLATFORM.url}/app/nouveau${footer}`,
  },
  {
    kind: "tip-publish",
    subject: "Votre site n'est pas encore en ligne",
    due: (_u, s, now) => s.hasSite && !s.published && s.firstProjectCreatedAt !== null && now - +s.firstProjectCreatedAt > DAY,
    text: (u, s) => `Bonjour ${u.name},\n\nVotre site est prêt dans l'atelier. Il ne reste qu'à le publier : onglet « Publier », choisissez son adresse, et il est visible de tous.\n\nOuvrir l'atelier : ${PLATFORM.url}/app/atelier/${s.firstProjectId}${footer}`,
  },
  {
    kind: "tip-products",
    subject: "Ajoutez vos produits et recevez vos premières commandes",
    due: (u, s, now) => s.published && !s.hasProduct && now - +u.createdAt > 2 * DAY,
    text: (u, s) =>
      `Bonjour ${u.name},\n\nVotre site est en ligne. Pour vendre, ajoutez vos produits : chacun a sa page et son formulaire de commande, payé à la livraison. Vous êtes prévenu à chaque commande.\n\nAjouter un produit : ${PLATFORM.url}/app/boutique/${s.firstProjectId}/produits${footer}`,
  },
];

/** Passage quotidien : envoie les conseils dus. Idempotent. */
export async function runOnboardingEmails(now = Date.now()): Promise<{ checked: number; sent: number }> {
  const repo = await getRepo();
  const users = await repo.listRecentUsers(new Date(now - 14 * DAY), 500);
  let sent = 0;
  for (const user of users) {
    if (user.disabled) continue;
    const kinds = await repo.onboardingKinds(user.id);
    if (kinds.includes("optout")) continue;
    const workspace = (await repo.listWorkspacesForUser(user.id)).find((w) => w.role === "owner");
    if (!workspace) continue;
    const state = await onboardingState(user, workspace.id);
    // Au plus un conseil par passage et par personne.
    const tip = TIPS.find((t) => !kinds.includes(t.kind) && t.due(user, state, now));
    if (!tip || !(await repo.markOnboarding(user.id, tip.kind))) continue;
    try {
      await sendMail({ to: user.email, subject: tip.subject, text: tip.text(user, state) });
      sent++;
    } catch (error) {
      await repo.deleteOnboarding(user.id, tip.kind);
      console.error("[accueil] envoi impossible", error instanceof Error ? error.message : error);
    }
  }
  return { checked: users.length, sent };
}

export async function setTipsEmails(user: User, enabled: boolean): Promise<void> {
  const repo = await getRepo();
  if (enabled) await repo.deleteOnboarding(user.id, "optout");
  else await repo.markOnboarding(user.id, "optout");
}

export async function tipsEmailsEnabled(user: User): Promise<boolean> {
  const repo = await getRepo();
  return !(await repo.onboardingKinds(user.id)).includes("optout");
}
