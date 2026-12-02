"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorMessage } from "@/components/studio/api";
import { Button } from "@/components/ui";

function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(url: string, body: unknown, method = "POST") {
    setBusy(true);
    setError(null);
    try {
      await api(url, { method, body });
      router.refresh();
      return true;
    } catch (e) {
      setError(errorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}

export function UserControls({ id, disabled, role, canWrite, emailVerified }: { id: string; disabled: boolean; role: string; canWrite: boolean; emailVerified: boolean }) {
  const { busy, error, run } = useAction();
  if (!canWrite) return null;
  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex flex-wrap items-center gap-2">
        {!emailVerified && (
          <Button type="button" size="sm" variant="secondary" className="h-8" disabled={busy} title="À utiliser si l'envoi d'e-mails n'est pas encore configuré, après avoir vérifié l'identité de la personne." onClick={() => run(`/api/admin/users/${id}`, { confirmEmail: true }, "PATCH")}>
            Confirmer l&apos;e-mail
          </Button>
        )}
        <select aria-label="Rôle" defaultValue={role} disabled={busy} onChange={(e) => run(`/api/admin/users/${id}`, { platformRole: e.target.value }, "PATCH")} className="h-8 rounded-lg border border-line bg-white px-2 text-xs">
          <option value="user">Client</option>
          <option value="support">Support</option>
          <option value="admin">Administrateur</option>
        </select>
        <Button type="button" size="sm" variant={disabled ? "secondary" : "danger"} className="h-8" disabled={busy} onClick={() => run(`/api/admin/users/${id}`, { disabled: !disabled }, "PATCH")}>
          {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
          {disabled ? "Réactiver" : "Suspendre"}
        </Button>
      </div>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

export function WorkspaceControls({ workspaceId, planId }: { workspaceId: string; planId: string }) {
  const { busy, error, run } = useAction();
  const [delta, setDelta] = useState("");
  const [note, setNote] = useState("");
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Offre" defaultValue={planId} disabled={busy} onChange={(e) => run(`/api/admin/workspaces/${workspaceId}/plan`, { planId: e.target.value })} className="h-8 rounded-lg border border-line bg-white px-2 text-xs">
          <option value="free">Gratuit</option>
          <option value="starter">Starter</option>
          <option value="pro">Pro</option>
          <option value="business">Business</option>
        </select>
        <form
          className="flex items-center gap-1"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run(`/api/admin/workspaces/${workspaceId}/credits`, { delta: Number(delta), note })) {
              setDelta("");
              setNote("");
            }
          }}
        >
          <input aria-label="Crédits (+/-)" value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="±crédits" inputMode="numeric" className="h-8 w-20 rounded-lg border border-line px-2 text-xs" />
          <input aria-label="Motif" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Motif" className="h-8 w-32 rounded-lg border border-line px-2 text-xs" />
          <Button type="submit" size="sm" variant="secondary" className="h-8" disabled={busy || !delta || note.trim().length < 3}>
            OK
          </Button>
        </form>
      </div>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

export function UnpublishControl({ projectId }: { projectId: string }) {
  const { busy, error, run } = useAction();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  if (!open)
    return (
      <Button type="button" size="sm" variant="ghost" className="text-danger" onClick={() => setOpen(true)}>
        Retirer de la ligne
      </Button>
    );
  return (
    <form
      className="flex flex-wrap items-center gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        void run(`/api/admin/projects/${projectId}/unpublish`, { reason });
      }}
    >
      <input aria-label="Motif" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Motif (journalisé)" className="h-8 w-48 rounded-lg border border-line px-2 text-xs" />
      <Button type="submit" size="sm" variant="danger" className="h-8" disabled={busy || reason.trim().length < 3}>
        Confirmer
      </Button>
      <Button type="button" size="sm" variant="ghost" className="h-8" onClick={() => setOpen(false)}>
        Annuler
      </Button>
      {error && <p className="w-full text-xs text-danger">{error}</p>}
    </form>
  );
}

export function CloseReport({ id }: { id: string }) {
  const { busy, error, run } = useAction();
  return (
    <div>
      <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => run(`/api/admin/reports/${id}`, {})}>
        Clore
      </Button>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
