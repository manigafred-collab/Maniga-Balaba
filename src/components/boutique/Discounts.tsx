"use client";

import { Loader2, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { api, errorMessage } from "@/components/studio/api";
import { Alert, Badge, Button, Field, Input, Select } from "@/components/ui";
import type { DiscountCode } from "@/server/db/types";
import { money, MoneyInput, Section } from "./common";

type Form = { code: string; type: "percent" | "fixed"; value: number; minTotal: number; maxUses: number | null; startsAt: string; endsAt: string };
const EMPTY: Form = { code: "", type: "percent", value: 10, minTotal: 0, maxUses: null, startsAt: "", endsAt: "" };

export function Discounts({ projectId, currency, initial, readOnly }: { projectId: string; currency: string; initial: DiscountCode[]; readOnly: boolean }) {
  const [list, setList] = useState(initial);
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const day = (d: Date | string | null) => (d ? new Date(d).toLocaleDateString("fr-FR") : null);

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const describe = (d: DiscountCode) => (d.type === "percent" ? `−${d.value} %` : `−${money(d.value, currency)}`);
  const state = (d: DiscountCode) => {
    const now = Date.now();
    if (!d.active) return <Badge>Désactivé</Badge>;
    if (d.endsAt && new Date(d.endsAt).getTime() < now) return <Badge tone="danger">Expiré</Badge>;
    if (d.maxUses !== null && d.usedCount >= d.maxUses) return <Badge tone="danger">Épuisé</Badge>;
    if (d.startsAt && new Date(d.startsAt).getTime() > now) return <Badge tone="warning">À venir</Badge>;
    return <Badge tone="success">Actif</Badge>;
  };

  return (
    <Section
      title="Codes promo"
      description="Le client saisit le code dans le formulaire de commande ; la réduction s'applique au montant des produits (hors livraison)."
      actions={
        !readOnly &&
        !form && (
          <Button type="button" size="sm" onClick={() => setForm(EMPTY)}>
            <Plus aria-hidden="true" /> Créer un code
          </Button>
        )
      }
    >
      {form && (
        <form
          className="grid gap-3 rounded-xl border border-line p-4 sm:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault();
            void run("create", async () => {
              const body = { ...form, startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null, endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null };
              const { discount } = await api<{ discount: DiscountCode }>(`/api/boutique/${projectId}/discounts`, { body });
              setList([discount, ...list]);
              setForm(null);
            });
          }}
        >
          <Field label="Code" htmlFor="dc-code" hint="Lettres et chiffres, ex. BIENVENUE10">
            <Input id="dc-code" required value={form.code} maxLength={30} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "") })} />
          </Field>
          <Field label="Type" htmlFor="dc-type">
            <Select id="dc-type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as Form["type"], value: e.target.value === "percent" ? 10 : 0 })}>
              <option value="percent">Pourcentage</option>
              <option value="fixed">Montant fixe</option>
            </Select>
          </Field>
          <Field label={form.type === "percent" ? "Réduction (%)" : "Réduction"} htmlFor="dc-value">
            {form.type === "percent" ? (
              <Input id="dc-value" inputMode="numeric" value={form.value} onChange={(e) => setForm({ ...form, value: Math.min(100, Number(e.target.value.replace(/\D/g, "")) || 0) })} />
            ) : (
              <MoneyInput id="dc-value" value={form.value} currency={currency} onChange={(v) => setForm({ ...form, value: v ?? 0 })} />
            )}
          </Field>
          <Field label="Montant minimum (facultatif)" htmlFor="dc-min">
            <MoneyInput id="dc-min" value={form.minTotal || null} currency={currency} allowEmpty onChange={(v) => setForm({ ...form, minTotal: v ?? 0 })} />
          </Field>
          <Field label="Nombre d'utilisations max. (facultatif)" htmlFor="dc-max">
            <Input id="dc-max" inputMode="numeric" value={form.maxUses ?? ""} onChange={(e) => setForm({ ...form, maxUses: e.target.value.replace(/\D/g, "") ? Number(e.target.value.replace(/\D/g, "")) : null })} />
          </Field>
          <div />
          <Field label="Début (facultatif)" htmlFor="dc-start">
            <Input id="dc-start" type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} />
          </Field>
          <Field label="Fin (facultatif)" htmlFor="dc-end">
            <Input id="dc-end" type="datetime-local" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} />
          </Field>
          <div className="flex items-end gap-2">
            <Button type="submit" disabled={busy !== null || form.value < 1}>
              {busy === "create" && <Loader2 className="animate-spin" aria-hidden="true" />}
              Créer le code
            </Button>
            <Button type="button" variant="ghost" onClick={() => setForm(null)}>
              Annuler
            </Button>
          </div>
        </form>
      )}
      {error && <Alert tone="danger">{error}</Alert>}
      {list.length === 0 ? (
        <p className="text-sm text-muted">Aucun code promo.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {list.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-3 py-3">
              <code className="rounded-lg bg-ink/5 px-2 py-1 font-semibold">{d.code}</code>
              <span className="font-semibold">{describe(d)}</span>
              {state(d)}
              <span className="flex-1 text-sm text-muted">
                {d.usedCount} utilisation{d.usedCount > 1 ? "s" : ""}
                {d.maxUses !== null && ` / ${d.maxUses}`}
                {d.minTotal > 0 && ` · dès ${money(d.minTotal, currency)}`}
                {d.endsAt && ` · jusqu'au ${day(d.endsAt)}`}
              </span>
              {!readOnly && (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={busy !== null}
                    onClick={() =>
                      void run(d.id, async () => {
                        const { discount } = await api<{ discount: DiscountCode }>(`/api/boutique/${projectId}/discounts/${d.id}`, {
                          method: "PUT",
                          body: { code: d.code, type: d.type, value: d.value, minTotal: d.minTotal, maxUses: d.maxUses, startsAt: d.startsAt ? new Date(d.startsAt).toISOString() : null, endsAt: d.endsAt ? new Date(d.endsAt).toISOString() : null, active: !d.active },
                        });
                        setList(list.map((x) => (x.id === d.id ? discount : x)));
                      })
                    }
                  >
                    {d.active ? "Désactiver" : "Activer"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-danger"
                    aria-label={`Supprimer ${d.code}`}
                    disabled={busy !== null}
                    onClick={() =>
                      void run(d.id, async () => {
                        await api(`/api/boutique/${projectId}/discounts/${d.id}`, { method: "DELETE" });
                        setList(list.filter((x) => x.id !== d.id));
                      })
                    }
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
