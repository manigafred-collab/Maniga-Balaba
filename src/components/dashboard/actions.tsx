"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorMessage } from "@/components/studio/api";
import { Alert, Button, Field, Input } from "@/components/ui";

/** Suppression d'un site : il faut saisir son nom exact. Le site en ligne est d'abord dépublié. */
export function DeleteProject({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!open) {
    return (
      <Button type="button" variant="ghost" size="sm" className="text-danger" onClick={() => setOpen(true)}>
        Supprimer
      </Button>
    );
  }
  return (
    <form
      className="flex w-full flex-col gap-2 rounded-xl border border-danger/30 bg-danger-soft p-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await api(`/api/projects/${id}`, { method: "DELETE", body: { confirmName: value } });
          router.refresh();
        } catch (err) {
          setError(errorMessage(err));
          setBusy(false);
        }
      }}
    >
      <label htmlFor={`del-${id}`} className="text-sm text-danger">
        Le site sera dépublié puis supprimé de votre espace. Pour confirmer, saisissez <strong>{name}</strong>.
      </label>
      <Input id={`del-${id}`} value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" className="h-10 bg-white" />
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" variant="danger" size="sm" disabled={busy || value.trim() !== name}>
          {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
          Supprimer définitivement de mon espace
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Annuler
        </Button>
      </div>
    </form>
  );
}

export function CheckoutButton({ planId, label, disabled }: { planId: string; label: string; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        disabled={disabled || busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            const { url } = await api<{ url: string }>("/api/billing/checkout", { body: { planId } });
            window.location.href = url;
          } catch (err) {
            setError(errorMessage(err));
            setBusy(false);
          }
        }}
      >
        {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
        {label}
      </Button>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}

export function PasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [state, setState] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex max-w-md flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setState(null);
        try {
          await api("/api/account/password", { body: { current, next } });
          setCurrent("");
          setNext("");
          setState({ tone: "success", text: "Mot de passe modifié. Vos autres sessions ont été fermées." });
        } catch (err) {
          setState({ tone: "danger", text: errorMessage(err) });
        } finally {
          setBusy(false);
        }
      }}
    >
      <Field label="Mot de passe actuel" htmlFor="pw-current">
        <Input id="pw-current" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
      </Field>
      <Field label="Nouveau mot de passe" htmlFor="pw-next" hint="10 caractères au moins.">
        <Input id="pw-next" type="password" autoComplete="new-password" minLength={10} value={next} onChange={(e) => setNext(e.target.value)} required />
      </Field>
      {state && <Alert tone={state.tone}>{state.text}</Alert>}
      <Button type="submit" className="w-fit" disabled={busy}>
        {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
        Modifier le mot de passe
      </Button>
    </form>
  );
}

export function ActionButton({ url, method = "POST", label, done, variant = "secondary" }: { url: string; method?: "POST" | "DELETE"; label: string; done: string; variant?: "secondary" | "danger" }) {
  const [state, setState] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        type="button"
        variant={variant}
        size="sm"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setState(null);
          try {
            await api(url, { method, body: {} });
            setState({ tone: "success", text: done });
          } catch (err) {
            setState({ tone: "danger", text: errorMessage(err) });
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
        {label}
      </Button>
      {state && <p className={state.tone === "success" ? "text-sm text-success" : "text-sm text-danger"}>{state.text}</p>}
    </div>
  );
}

/** Suppression du compte : adresse e-mail à saisir et mot de passe. */
export function DeleteAccount({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!open) {
    return (
      <Button type="button" variant="secondary" className="self-start text-danger" onClick={() => setOpen(true)}>
        Supprimer mon compte
      </Button>
    );
  }
  return (
    <form
      className="flex flex-col gap-3 rounded-xl border border-danger/30 bg-danger-soft p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await api("/api/account/delete", { body: { confirm, password } });
          window.location.href = "/";
        } catch (err) {
          setError(errorMessage(err));
          setBusy(false);
        }
      }}
    >
      <p className="text-sm text-danger">
        Vos sites seront dépubliés et supprimés, vos données personnelles effacées. Cette action est définitive. Saisissez <strong>{email}</strong> pour confirmer.
      </p>
      <Field label="Adresse e-mail" htmlFor="del-confirm">
        <Input id="del-confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" className="bg-white" />
      </Field>
      <Field label="Mot de passe" htmlFor="del-password" hint="Compte créé avec Google : définissez d'abord un mot de passe avec « Mot de passe oublié ».">
        <Input id="del-password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" className="bg-white" />
      </Field>
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" variant="danger" disabled={busy || confirm.trim().toLowerCase() !== email}>
          {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
          Supprimer définitivement
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Annuler
        </Button>
      </div>
    </form>
  );
}
