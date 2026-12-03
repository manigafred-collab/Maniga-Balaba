import type { Metadata } from "next";
import Link from "next/link";
import { AcceptInvitation } from "@/components/team/Team";
import { Alert } from "@/components/ui";
import { currentSession } from "@/server/auth/session";
import { describeInvitation } from "@/server/services/team";

export const metadata: Metadata = { title: "Invitation", robots: { index: false } };

export default async function InvitationPage({ searchParams }: { searchParams: Promise<{ jeton?: string }> }) {
  const token = (await searchParams).jeton ?? "";
  const invitation = token ? await describeInvitation(token) : null;
  if (!invitation) {
    return (
      <div className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold">Invitation non valable</h1>
        <p className="text-muted">Ce lien a expiré, a déjà été utilisé ou est incomplet. Demandez une nouvelle invitation.</p>
      </div>
    );
  }
  const session = await currentSession();
  const here = `/invitation?jeton=${encodeURIComponent(token)}`;
  const role = invitation.role === "editor" ? "éditeur (sites, produits, commandes)" : "lecteur";
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Rejoindre {invitation.workspaceName || "un espace"}</h1>
      <p className="text-muted">
        {invitation.inviterName || "Le propriétaire"} vous invite comme {role}. L&apos;invitation est réservée à <strong>{invitation.email}</strong>.
      </p>
      {!session ? (
        <div className="flex flex-col gap-2">
          <Link href={`/connexion?suite=${encodeURIComponent(here)}`} className="rounded-xl bg-indigo px-4 py-2.5 text-center font-semibold text-white">
            Se connecter
          </Link>
          <Link href={`/inscription?suite=${encodeURIComponent(here)}`} className="rounded-xl border border-line px-4 py-2.5 text-center font-semibold">
            Créer un compte avec {invitation.email}
          </Link>
        </div>
      ) : session.user.email !== invitation.email ? (
        <Alert tone="warning">
          Vous êtes connecté avec {session.user.email}. Déconnectez-vous puis connectez-vous (ou créez un compte) avec {invitation.email}.
        </Alert>
      ) : !session.user.emailVerifiedAt ? (
        <Alert tone="info">Confirmez d&apos;abord votre adresse e-mail grâce au lien reçu à l&apos;inscription, puis revenez sur cette page.</Alert>
      ) : (
        <AcceptInvitation token={token} />
      )}
    </div>
  );
}
