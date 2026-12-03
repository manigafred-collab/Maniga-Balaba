"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert, Button, Field, Input } from "@/components/ui";

async function postJson(url: string, body: unknown) {
  const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = (await response.json().catch(() => ({}))) as { error?: string; details?: { fields?: Record<string, string> } };
  return { ok: response.ok, data };
}

/** N'accepte que les redirections internes à la plateforme. */
export function safeNext(next: string | null | undefined, fallback = "/app"): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}

export function SignupForm({ next, turnstileSiteKey }: { next?: string; turnstileSiteKey?: string | null }) {
  const router = useRouter();
  useEffect(() => {
    if (!turnstileSiteKey || document.querySelector("script[data-turnstile]")) return;
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    script.async = true;
    script.dataset.turnstile = "1";
    document.head.appendChild(script);
  }, [turnstileSiteKey]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const form = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const { ok, data } = await postJson("/api/auth/signup", form);
      if (!ok) {
        setError(data.error ?? "Inscription impossible.");
        return;
      }
      router.push(safeNext(next, "/app/nouveau"));
      router.refresh();
    } catch {
      setError("Connexion impossible. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label="Votre nom" htmlFor="name">
        <Input id="name" name="name" autoComplete="name" maxLength={80} />
      </Field>
      <Field label="Adresse e-mail" htmlFor="email">
        <Input id="email" name="email" type="email" required autoComplete="email" maxLength={120} />
      </Field>
      <Field label="Mot de passe" htmlFor="password" hint="10 caractères au moins.">
        <Input id="password" name="password" type="password" required minLength={10} autoComplete="new-password" />
      </Field>
      {turnstileSiteKey && <div className="cf-turnstile" data-sitekey={turnstileSiteKey} data-language="fr" />}
      {error && <Alert tone="danger">{error}</Alert>}
      <Button type="submit" size="lg" disabled={busy}>
        {busy ? "Création du compte…" : "Créer mon compte"}
      </Button>
      <p className="text-center text-sm text-muted">
        Déjà inscrit ? <Link href={`/connexion${next ? `?suite=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-indigo">Se connecter</Link>
      </p>
    </form>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { ok, data } = await postJson("/api/auth/login", Object.fromEntries(new FormData(event.currentTarget)));
      if (!ok) {
        setError(data.error ?? "Connexion impossible.");
        return;
      }
      router.push(safeNext(next));
      router.refresh();
    } catch {
      setError("Connexion impossible. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label="Adresse e-mail" htmlFor="email">
        <Input id="email" name="email" type="email" required autoComplete="email" />
      </Field>
      <Field label="Mot de passe" htmlFor="password">
        <Input id="password" name="password" type="password" required autoComplete="current-password" />
      </Field>
      {error && <Alert tone="danger">{error}</Alert>}
      <Button type="submit" size="lg" disabled={busy}>
        {busy ? "Connexion…" : "Se connecter"}
      </Button>
      <div className="flex justify-between text-sm">
        <Link href="/mot-de-passe-oublie" className="font-semibold text-indigo">Mot de passe oublié ?</Link>
        <Link href={`/inscription${next ? `?suite=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-indigo">Créer un compte</Link>
      </div>
    </form>
  );
}

export function ForgotForm() {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const { ok, data } = await postJson("/api/auth/forgot", Object.fromEntries(new FormData(event.currentTarget))).catch(() => ({ ok: false, data: { error: "Connexion impossible." } as { error?: string } }));
    setBusy(false);
    if (ok) setSent(true);
    else setError(data.error ?? "Envoi impossible.");
  }
  if (sent) return <Alert tone="success">Si un compte existe avec cette adresse, un lien de réinitialisation vient d&apos;être envoyé. Il expire dans une heure.</Alert>;
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label="Adresse e-mail" htmlFor="email">
        <Input id="email" name="email" type="email" required autoComplete="email" />
      </Field>
      {error && <Alert tone="danger">{error}</Alert>}
      <Button type="submit" size="lg" disabled={busy}>{busy ? "Envoi…" : "Recevoir un lien"}</Button>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    const { ok, data } = await postJson("/api/auth/reset", { token, password }).catch(() => ({ ok: false, data: { error: "Connexion impossible." } as { error?: string } }));
    setBusy(false);
    if (ok) router.push("/connexion?reinitialise=1");
    else setError(data.error ?? "Réinitialisation impossible.");
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label="Nouveau mot de passe" htmlFor="password" hint="10 caractères au moins. Toutes vos sessions ouvertes seront fermées.">
        <Input id="password" name="password" type="password" required minLength={10} autoComplete="new-password" />
      </Field>
      {error && <Alert tone="danger">{error}</Alert>}
      <Button type="submit" size="lg" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer le mot de passe"}</Button>
    </form>
  );
}
