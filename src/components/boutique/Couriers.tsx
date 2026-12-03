"use client";

import { Loader2, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorMessage } from "@/components/studio/api";
import { Alert, Badge, Button, Field, Input } from "@/components/ui";
import type { Courier, Remittance } from "@/server/db/types";
import { money, MoneyInput, Section } from "./common";

type Row = { courier: Courier; inProgress: number; inProgressAmount: number; delivered: number; returned: number; collected: number; remitted: number; due: number };

export function Couriers({ projectId, currency, rows, remittances, readOnly }: { projectId: string; currency: string; rows: Row[]; remittances: Remittance[]; readOnly: boolean }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [amounts, setAmounts] = useState<Record<string, number | null>>({});
  const m = (v: number) => money(v, currency);
  const fmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" });

  async function run(key: string, fn: () => Promise<unknown>) {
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
      {error && <Alert tone="danger">{error}</Alert>}
      <Section
        title="Livreurs"
        description="Attribuez les commandes à vos livreurs (onglet Commandes). Une commande livrée est de l'argent que le livreur détient ; notez ses versements pour savoir ce qu'il vous doit."
      >
        {rows.length === 0 ? (
          <p className="text-sm text-muted">Aucun livreur pour l&apos;instant.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="text-muted">
                <tr className="border-b border-line">
                  <th className="py-2 font-semibold">Livreur</th>
                  <th className="py-2 text-right font-semibold">En cours</th>
                  <th className="py-2 text-right font-semibold">Livrées</th>
                  <th className="py-2 text-right font-semibold">Encaissé</th>
                  <th className="py-2 text-right font-semibold">Reversé</th>
                  <th className="py-2 text-right font-semibold">Reste dû</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.courier.id} className="border-b border-line align-top">
                    <td className="py-3">
                      <span className="font-semibold">{r.courier.name}</span> {!r.courier.active && <Badge>Inactif</Badge>}
                      {r.courier.phone && <span className="block text-muted">{r.courier.phone}</span>}
                    </td>
                    <td className="py-3 text-right">
                      {r.inProgress}
                      <span className="block text-muted">{m(r.inProgressAmount)}</span>
                    </td>
                    <td className="py-3 text-right">
                      {r.delivered}
                      {r.returned > 0 && <span className="block text-muted">{r.returned} retour{r.returned > 1 ? "s" : ""}</span>}
                    </td>
                    <td className="py-3 text-right">{m(r.collected)}</td>
                    <td className="py-3 text-right">{m(r.remitted)}</td>
                    <td className="py-3 text-right font-semibold">{r.due > 0 ? <span className="text-danger">{m(r.due)}</span> : m(r.due)}</td>
                    <td className="py-3">
                      <div className="flex flex-col items-end gap-2">
                        <a href={`/app/impression/${projectId}?type=feuille&livreur=${r.courier.id}`} target="_blank" rel="noopener" className="text-sm font-semibold text-indigo underline">
                          Feuille de route
                        </a>
                        {!readOnly && (
                          <div className="flex items-center gap-1">
                            <div className="w-36">
                              <MoneyInput id={`rem-${r.courier.id}`} value={amounts[r.courier.id] ?? null} currency={currency} allowEmpty placeholder="Versement" onChange={(v) => setAmounts({ ...amounts, [r.courier.id]: v })} />
                            </div>
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={busy !== null || !amounts[r.courier.id]}
                              onClick={() =>
                                void run(`rem-${r.courier.id}`, async () => {
                                  await api(`/api/boutique/${projectId}/couriers/${r.courier.id}/remittances`, { body: { amount: amounts[r.courier.id] } });
                                  setAmounts({ ...amounts, [r.courier.id]: null });
                                })
                              }
                            >
                              Noter
                            </Button>
                          </div>
                        )}
                        {!readOnly && (
                          <button type="button" className="text-xs text-muted underline" disabled={busy !== null} onClick={() => void run(`act-${r.courier.id}`, () => api(`/api/boutique/${projectId}/couriers/${r.courier.id}`, { method: "PATCH", body: { active: !r.courier.active } }))}>
                            {r.courier.active ? "Désactiver" : "Réactiver"}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!readOnly && (
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void run("add", async () => {
                await api(`/api/boutique/${projectId}/couriers`, { body: { name, phone } });
                setName("");
                setPhone("");
              });
            }}
          >
            <Field label="Nom du livreur" htmlFor="cr-name">
              <Input id="cr-name" required value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label="Téléphone" htmlFor="cr-phone">
              <Input id="cr-phone" value={phone} maxLength={40} onChange={(e) => setPhone(e.target.value)} />
            </Field>
            <Button type="submit" disabled={busy !== null}>
              {busy === "add" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Plus aria-hidden="true" />}
              Ajouter le livreur
            </Button>
          </form>
        )}
      </Section>
      {remittances.length > 0 && (
        <Section title="Derniers versements">
          <ul className="flex flex-col divide-y divide-line text-sm">
            {remittances.map((r) => (
              <li key={r.id} className="flex justify-between gap-3 py-2">
                <span>
                  {fmt.format(new Date(r.createdAt))} · {rows.find((x) => x.courier.id === r.courierId)?.courier.name ?? "Livreur"}
                  {r.note && <span className="text-muted"> — {r.note}</span>}
                </span>
                <strong>{m(r.amount)}</strong>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
