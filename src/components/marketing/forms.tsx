"use client";

import { useState } from "react";
import { Alert, Button, Field, Input, Select, Textarea } from "@/components/ui";

async function post(url: string, body: unknown): Promise<{ ok: boolean; error?: string }> {
  try {
    const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (response.ok) return { ok: true };
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    return { ok: false, error: data.error ?? "L'envoi a échoué." };
  } catch {
    return { ok: false, error: "Connexion impossible. Réessayez." };
  }
}

export function ContactForm() {
  const [state, setState] = useState<{ sent?: boolean; error?: string; busy?: boolean }>({});
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setState({ busy: true });
    const result = await post("/api/contact", { ...data, website: data.website || undefined });
    setState(result.ok ? { sent: true } : { error: result.error });
  }
  if (state.sent) return <Alert tone="success">Merci, votre message a été envoyé. Nous vous répondons rapidement.</Alert>;
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label="Nom" htmlFor="c-name"><Input id="c-name" name="name" required maxLength={80} autoComplete="name" /></Field>
      <Field label="E-mail" htmlFor="c-email"><Input id="c-email" name="email" type="email" required maxLength={120} autoComplete="email" /></Field>
      <Field label="Message" htmlFor="c-message"><Textarea id="c-message" name="message" required minLength={5} maxLength={3000} rows={5} /></Field>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px]" />
      {state.error && <Alert tone="danger">{state.error}</Alert>}
      <Button type="submit" disabled={state.busy}>{state.busy ? "Envoi…" : "Envoyer"}</Button>
    </form>
  );
}

export function ReportForm() {
  const [state, setState] = useState<{ sent?: boolean; error?: string; busy?: boolean }>({});
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState({ busy: true });
    const result = await post("/api/reports", Object.fromEntries(new FormData(event.currentTarget)));
    setState(result.ok ? { sent: true } : { error: result.error });
  }
  if (state.sent) return <Alert tone="success">Merci. Le signalement a été transmis à l&apos;équipe de modération.</Alert>;
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label="Adresse du site concerné" htmlFor="r-url"><Input id="r-url" name="url" type="url" required placeholder="https://…" /></Field>
      <Field label="Motif" htmlFor="r-reason">
        <Select id="r-reason" name="reason" required defaultValue="arnaque">
          <option value="arnaque">Arnaque ou tromperie</option>
          <option value="contenu_illicite">Contenu illicite</option>
          <option value="droits_auteur">Atteinte aux droits d&apos;auteur</option>
          <option value="usurpation">Usurpation d&apos;identité ou de marque</option>
          <option value="autre">Autre</option>
        </Select>
      </Field>
      <Field label="Précisions" htmlFor="r-details"><Textarea id="r-details" name="details" rows={4} maxLength={2000} /></Field>
      <Field label="Votre e-mail (facultatif)" htmlFor="r-email"><Input id="r-email" name="email" type="email" maxLength={120} /></Field>
      {state.error && <Alert tone="danger">{state.error}</Alert>}
      <Button type="submit" disabled={state.busy}>{state.busy ? "Envoi…" : "Envoyer le signalement"}</Button>
    </form>
  );
}
