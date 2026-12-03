"use client";

import { ClipboardCopy, Loader2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorMessage } from "@/components/studio/api";
import { Alert, Badge, Button, Field, Input, Select } from "@/components/ui";
import type { MemberInfo } from "@/server/db/types";

type Invitation = { id: string; email: string; role: "editor" | "viewer"; expiresAt: string | Date };
const ROLE: Record<string, string> = { owner: "Propriétaire", editor: "Éditeur", viewer: "Lecteur" };

export function TeamManager({ me, role, members, invitations, limit, planName }: { me: string; role: string; members: MemberInfo[]; invitations: Invitation[]; limit: number; planName: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [newRole, setNewRole] = useState<"editor" | "viewer">("editor");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<{ url: string; emailed: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const owner = role === "owner";

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key);
    setError(null);
    try {
      await fn();
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {owner && (
        <form
          className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5"
          onSubmit={(e) => {
            e.preventDefault();
            void run("invite", async () => {
              const res = await api<{ link: string; emailed: boolean }>("/api/team", { body: { email, role: newRole } });
              setLink({ url: res.link, emailed: res.emailed });
              setCopied(false);
              setEmail("");
            });
          }}
        >
          <h2 className="text-lg font-semibold">Inviter une personne</h2>
          <p className="text-sm text-muted">
            Éditeur : modifie les sites, les produits et traite les commandes. Lecteur : consulte seulement. Offre {planName} : {limit} membre{limit > 1 ? "s" : ""} au total, vous compris.
          </p>
          <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end">
            <Field label="Adresse e-mail" htmlFor="inv-email">
              <Input id="inv-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label="Rôle" htmlFor="inv-role">
              <Select id="inv-role" value={newRole} onChange={(e) => setNewRole(e.target.value as "editor" | "viewer")}>
                <option value="editor">Éditeur</option>
                <option value="viewer">Lecteur</option>
              </Select>
            </Field>
            <Button type="submit" disabled={busy !== null}>
              {busy === "invite" && <Loader2 className="animate-spin" aria-hidden="true" />}
              Inviter
            </Button>
          </div>
          {link && (
            <Alert tone="success">
              Invitation créée{link.emailed ? " et envoyée par e-mail" : ""}. Vous pouvez aussi transmettre ce lien vous-même (WhatsApp…) : il n&apos;est affiché qu&apos;une fois et expire dans 7 jours.
              <span className="mt-2 flex flex-wrap items-center gap-2">
                <code className="max-w-full break-all rounded bg-white/70 px-2 py-1 text-xs">{link.url}</code>
                <Button type="button" size="sm" variant="secondary" onClick={() => void navigator.clipboard.writeText(link.url).then(() => setCopied(true))}>
                  <ClipboardCopy aria-hidden="true" /> {copied ? "Copié" : "Copier"}
                </Button>
              </span>
            </Alert>
          )}
        </form>
      )}
      {error && <Alert tone="danger">{error}</Alert>}

      <section className="flex flex-col gap-2 rounded-2xl border border-line bg-white p-5">
        <h2 className="text-lg font-semibold">Membres ({members.length})</h2>
        <ul className="flex flex-col divide-y divide-line">
          {members.map((m) => (
            <li key={m.userId} className="flex flex-wrap items-center gap-3 py-3">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">
                  {m.name} {m.userId === me && <span className="text-sm font-normal text-muted">(vous)</span>}
                </span>
                <span className="block text-sm text-muted">{m.email}</span>
              </span>
              {owner && m.role !== "owner" ? (
                <>
                  <Select aria-label={`Rôle de ${m.name}`} className="h-9 w-36" value={m.role} disabled={busy !== null} onChange={(e) => void run(`role-${m.userId}`, () => api(`/api/team/members/${m.userId}`, { method: "PATCH", body: { role: e.target.value } }).then(() => undefined))}>
                    <option value="editor">Éditeur</option>
                    <option value="viewer">Lecteur</option>
                  </Select>
                  <Button variant="ghost" size="icon" className="text-danger" aria-label={`Retirer ${m.name}`} disabled={busy !== null} onClick={() => void run(`rm-${m.userId}`, () => api(`/api/team/members/${m.userId}`, { method: "DELETE" }).then(() => undefined))}>
                    <Trash2 aria-hidden="true" />
                  </Button>
                </>
              ) : (
                <Badge tone={m.role === "owner" ? "indigo" : "neutral"}>{ROLE[m.role]}</Badge>
              )}
              {!owner && m.userId === me && (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy !== null}
                  onClick={() =>
                    void run("leave", async () => {
                      await api(`/api/team/members/${m.userId}`, { method: "DELETE" });
                      window.location.href = "/app";
                    })
                  }
                >
                  Quitter cet espace
                </Button>
              )}
            </li>
          ))}
        </ul>
      </section>

      {owner && invitations.length > 0 && (
        <section className="flex flex-col gap-2 rounded-2xl border border-line bg-white p-5">
          <h2 className="text-lg font-semibold">Invitations en attente</h2>
          <ul className="flex flex-col divide-y divide-line">
            {invitations.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="flex-1">
                  {i.email} <span className="text-sm text-muted">· {ROLE[i.role]} · expire le {new Date(i.expiresAt).toLocaleDateString("fr-FR")}</span>
                </span>
                <Button variant="ghost" size="sm" className="text-danger" disabled={busy !== null} onClick={() => void run(`inv-${i.id}`, () => api(`/api/team/invitations/${i.id}`, { method: "DELETE" }).then(() => undefined))}>
                  Annuler
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export function AcceptInvitation({ token }: { token: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <Button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            await api("/api/team/accept", { body: { token } });
            window.location.href = "/app";
          } catch (e) {
            setError(errorMessage(e));
            setBusy(false);
          }
        }}
      >
        {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
        Rejoindre l&apos;espace
      </Button>
      {error && <Alert tone="danger">{error}</Alert>}
    </div>
  );
}

export function WorkspaceSwitcher({ current, workspaces }: { current: string; workspaces: { id: string; name: string; role: string }[] }) {
  const [busy, setBusy] = useState(false);
  if (workspaces.length < 2) return null;
  return (
    <div className="px-2">
      <label htmlFor="ws-switch" className="mb-1 block text-xs font-semibold text-muted">
        Espace de travail
      </label>
      <Select
        id="ws-switch"
        className="h-10 text-sm"
        value={current}
        disabled={busy}
        onChange={async (e) => {
          setBusy(true);
          try {
            await api("/api/account/workspace", { body: { workspaceId: e.target.value } });
            window.location.href = "/app";
          } catch {
            setBusy(false);
          }
        }}
      >
        {workspaces.map((w) => (
          <option key={w.id} value={w.id}>
            {w.name} ({ROLE[w.role]})
          </option>
        ))}
      </Select>
    </div>
  );
}
