import type { Metadata } from "next";
import { ActionButton, DeleteAccount, PasswordForm } from "@/components/dashboard/actions";
import { Badge, Card } from "@/components/ui";
import { PushToggle } from "@/components/dashboard/PushToggle";
import { TipsToggle } from "@/components/dashboard/TipsToggle";
import { appContext } from "@/server/context";
import { tipsEmailsEnabled } from "@/server/services/onboarding";

export const metadata: Metadata = { title: "Paramètres" };

export default async function SettingsPage() {
  const { user, workspace } = await appContext("/app/parametres");
  return (
    <>
      <h1 className="font-display text-4xl font-semibold tracking-tight">Paramètres</h1>
      <Card className="flex flex-col gap-3 p-6">
        <h2 className="text-lg font-semibold">Compte</h2>
        <dl className="grid gap-2 text-sm sm:grid-cols-[180px_1fr]">
          <dt className="text-muted">Nom</dt>
          <dd>{user.name}</dd>
          <dt className="text-muted">E-mail</dt>
          <dd className="flex flex-wrap items-center gap-2">
            {user.email} {user.emailVerifiedAt ? <Badge tone="success">Confirmé</Badge> : <Badge tone="warning">À confirmer</Badge>}
          </dd>
          <dt className="text-muted">Espace de travail</dt>
          <dd>{workspace.name}</dd>
        </dl>
        {!user.emailVerifiedAt && <ActionButton url="/api/auth/resend" label="Renvoyer le lien de confirmation" done="Lien envoyé. Pensez à vérifier les indésirables." />}
      </Card>
      <Card className="flex flex-col gap-3 p-6">
        <h2 className="text-lg font-semibold">Notifications</h2>
        <p className="text-sm text-muted">Recevez une alerte sur ce téléphone ou cet ordinateur à chaque nouvelle commande. À activer sur chaque appareil.</p>
        <PushToggle />
        <TipsToggle initial={await tipsEmailsEnabled(user)} />
      </Card>
      <Card className="flex flex-col gap-4 p-6">
        <h2 className="text-lg font-semibold">Mot de passe</h2>
        <PasswordForm />
      </Card>
      <Card className="flex flex-col gap-3 p-6">
        <h2 className="text-lg font-semibold">Sessions</h2>
        <p className="text-sm text-muted">Déconnectez les autres appareils (téléphone perdu, ordinateur partagé…). Cette session reste ouverte.</p>
        <ActionButton url="/api/account/sessions" method="DELETE" label="Déconnecter les autres appareils" done="Les autres sessions ont été fermées." />
      </Card>
      <Card className="flex flex-col gap-2 p-6 text-sm">
        <h2 className="text-lg font-semibold">Vos données</h2>
        <p className="text-muted">
          Pour obtenir une copie de vos données, écrivez au support depuis la page Contact. Les commandes de vos boutiques s&apos;exportent en CSV (Boutiques → Commandes). La suppression d&apos;un site se fait depuis « Mes sites ».
        </p>
        <DeleteAccount email={user.email} />
      </Card>
    </>
  );
}
