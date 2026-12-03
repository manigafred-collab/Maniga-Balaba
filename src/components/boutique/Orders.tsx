"use client";

import { ChevronDown, Download, Loader2, MessageCircle, Phone, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ORDER_STATUS_LABELS } from "@/commerce/status";
import { api, errorMessage } from "@/components/studio/api";
import { Alert, Badge, Button, Field, Input, Select, Textarea } from "@/components/ui";
import { cn } from "@/lib/cn";
import { ORDER_STATUSES, type Order, type OrderStatus, type Product } from "@/server/db/types";
import { MoneyInput, money, StatusBadge, whatsappLink } from "./common";

const NEXT_STEPS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["shipped", "delivered", "cancelled"],
  shipped: ["delivered", "returned"],
  delivered: ["returned"],
  cancelled: ["pending"],
  returned: ["pending"],
};

const ACTION_LABEL: Record<OrderStatus, string> = {
  pending: "Remettre en attente",
  confirmed: "Confirmer",
  shipped: "Marquer expédiée",
  delivered: "Marquer livrée",
  cancelled: "Annuler",
  returned: "Marquer retournée",
};

export function OrdersFilters({ base, status, query, counts }: { base: string; status?: OrderStatus; query: string; counts: Record<string, number> }) {
  const router = useRouter();
  const [text, setText] = useState(query);
  const href = (s?: OrderStatus) => `${base}?${new URLSearchParams({ ...(s ? { status: s } : {}), ...(query ? { query } : {}) })}`;
  const exportHref = `/api/boutique/${base.split("/")[3]}/orders/export?${new URLSearchParams({ ...(status ? { status } : {}), ...(query ? { query } : {}) })}`;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5">
        {[undefined, ...ORDER_STATUSES].map((s) => (
          <Link
            key={s ?? "all"}
            href={href(s)}
            aria-current={s === status ? "page" : undefined}
            className={cn("rounded-full border px-3 py-1.5 text-sm", s === status ? "border-indigo bg-indigo text-white" : "border-line bg-white hover:border-ink")}
          >
            {s ? ORDER_STATUS_LABELS[s] : "Toutes"} <span className="opacity-70">({s ? (counts[s] ?? 0) : counts.all})</span>
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <form
          className="flex flex-1 items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            router.push(`${base}?${new URLSearchParams({ ...(status ? { status } : {}), ...(text.trim() ? { query: text.trim() } : {}) })}`);
          }}
        >
          <label htmlFor="order-search" className="sr-only">
            Rechercher une commande
          </label>
          <Input id="order-search" value={text} onChange={(e) => setText(e.target.value)} placeholder="N°, nom, téléphone ou ville" className="h-10 max-w-sm" />
          <Button type="submit" variant="secondary" size="sm">
            <Search aria-hidden="true" /> Rechercher
          </Button>
        </form>
        <a href={exportHref} className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-white px-3 text-sm font-semibold hover:border-ink">
          <Download className="size-4" aria-hidden="true" /> Exporter (CSV)
        </a>
      </div>
    </div>
  );
}

type Member = { userId: string; name: string };
type CourierLite = { id: string; name: string; active: boolean };

export function OrderList({
  projectId,
  orders,
  currency,
  dial,
  siteName,
  readOnly,
  openNumber,
  timeZone,
  members = [],
  couriers = [],
}: {
  projectId: string;
  orders: Order[];
  currency: string;
  dial: string;
  siteName: string;
  readOnly: boolean;
  openNumber?: number;
  timeZone: string;
  members?: Member[];
  couriers?: CourierLite[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(orders.find((o) => o.number === openNumber)?.id ?? null);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone });
  const time = new Intl.DateTimeFormat("fr-FR", { weekday: "short", hour: "2-digit", minute: "2-digit", timeZone });
  const nameOf = (id: string | null) => members.find((m) => m.userId === id)?.name.split(" ")[0];
  if (!orders.length) return <p className="rounded-2xl border border-line bg-white p-6 text-muted">Aucune commande ne correspond.</p>;

  async function bulk(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/boutique/${projectId}/orders/bulk`, { body: { ids: selected, ...body } });
      setSelected([]);
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const printHref = (type: string) => `/app/impression/${projectId}?type=${type}&ids=${selected.join(",")}`;

  return (
    <div className="flex flex-col gap-2">
      {selected.length > 0 && (
        <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-2xl border border-indigo/30 bg-indigo-soft p-3 text-sm">
          <strong>{selected.length} sélectionnée{selected.length > 1 ? "s" : ""}</strong>
          {!readOnly && (
            <>
              <Button size="sm" disabled={busy} onClick={() => void bulk({ action: "status", status: "confirmed" })}>
                Confirmer
              </Button>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => void bulk({ action: "status", status: "shipped" })}>
                Marquer expédiées
              </Button>
              {couriers.some((c) => c.active) && (
                <Select aria-label="Attribuer au livreur" className="h-9 w-48 text-sm" value="" disabled={busy} onChange={(e) => e.target.value && void bulk({ action: "courier", courierId: e.target.value === "-" ? null : e.target.value })}>
                  <option value="">Attribuer au livreur…</option>
                  {couriers.filter((c) => c.active).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                  <option value="-">Aucun livreur</option>
                </Select>
              )}
              {members.length > 1 && (
                <Select aria-label="Confier à" className="h-9 w-44 text-sm" value="" disabled={busy} onChange={(e) => e.target.value && void bulk({ action: "assign", assignee: e.target.value === "-" ? null : e.target.value })}>
                  <option value="">Confier à…</option>
                  {members.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.name}
                    </option>
                  ))}
                  <option value="-">Personne</option>
                </Select>
              )}
            </>
          )}
          <a href={printHref("bordereaux")} target="_blank" rel="noopener" className="inline-flex h-9 items-center rounded-xl border border-line bg-white px-3 font-semibold">
            Bordereaux
          </a>
          <a href={printHref("feuille")} target="_blank" rel="noopener" className="inline-flex h-9 items-center rounded-xl border border-line bg-white px-3 font-semibold">
            Feuille de route
          </a>
          <button type="button" className="ml-auto text-sm underline" onClick={() => setSelected([])}>
            Tout désélectionner
          </button>
        </div>
      )}
      {error && <Alert tone="danger">{error}</Alert>}
      <ul className="flex flex-col gap-2">
        {orders.map((o) => {
          const c = o.confirmation ?? {};
          const courier = couriers.find((x) => x.id === o.courierId);
          return (
            <li key={o.id} className={cn("overflow-hidden rounded-2xl border bg-white", selected.includes(o.id) ? "border-indigo" : "border-line")}>
              <div className="flex items-stretch">
                <label className="flex items-center pl-4">
                  <span className="sr-only">Sélectionner la commande n° {o.number}</span>
                  <input type="checkbox" checked={selected.includes(o.id)} onChange={(e) => setSelected(e.target.checked ? [...selected, o.id] : selected.filter((x) => x !== o.id))} />
                </label>
                <button type="button" aria-expanded={open === o.id} onClick={() => setOpen(open === o.id ? null : o.id)} className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1 p-4 text-left hover:bg-paper">
                  <span className="w-14 font-semibold">n° {o.number}</span>
                  <span className="min-w-40 flex-1">
                    <span className="block font-semibold">{o.customer.name}</span>
                    <span className="block text-sm text-muted">
                      {o.customer.phone}
                      {o.customer.city && ` · ${o.customer.city}`}
                    </span>
                    <span className="mt-1 flex flex-wrap gap-1">
                      {o.flags?.includes("doublon") && <Badge tone="warning">Doublon probable</Badge>}
                      {o.status === "pending" && c.outcome === "unreachable" && <Badge tone="danger">Injoignable ×{c.attempts}</Badge>}
                      {o.status === "pending" && c.outcome === "callback" && <Badge tone="indigo">À rappeler{c.callbackAt ? ` ${time.format(new Date(c.callbackAt))}` : ""}</Badge>}
                      {courier && <Badge>Livreur : {courier.name}</Badge>}
                      {o.assignee && members.length > 1 && <Badge>{nameOf(o.assignee)}</Badge>}
                    </span>
                  </span>
                  <span className="hidden min-w-40 flex-1 text-sm text-muted md:block">{o.items.map((i) => `${i.quantity} × ${i.name}`).join(", ")}</span>
                  <span className="w-28 text-right font-semibold">{money(o.total, o.currency || currency)}</span>
                  <span className="w-24">
                    <StatusBadge status={o.status} />
                  </span>
                  <span className="w-28 text-right text-sm text-muted">{fmt.format(new Date(o.createdAt))}</span>
                  <ChevronDown className={cn("size-4 shrink-0 transition-transform", open === o.id && "rotate-180")} aria-hidden="true" />
                </button>
              </div>
              {open === o.id && <OrderDetail projectId={projectId} order={o} dial={dial} siteName={siteName} readOnly={readOnly} fmt={fmt} members={members} couriers={couriers} />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function OrderDetail({
  projectId,
  order: initial,
  dial,
  siteName,
  readOnly,
  fmt,
  members,
  couriers,
}: {
  projectId: string;
  order: Order;
  dial: string;
  siteName: string;
  readOnly: boolean;
  fmt: Intl.DateTimeFormat;
  members: Member[];
  couriers: CourierLite[];
}) {
  const router = useRouter();
  const [order, setOrder] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [customer, setCustomer] = useState(order.customer);
  const [note, setNote] = useState("");
  const [callbackAt, setCallbackAt] = useState("");
  const [history, setHistory] = useState<{ total: number; delivered: number; refused: number; open: number; blocked: boolean } | null>(null);
  const m = (v: number) => money(v, order.currency);
  useEffect(() => {
    let alive = true;
    api<{ total: number; delivered: number; refused: number; open: number; blocked: boolean }>(`/api/boutique/${projectId}/orders/${order.id}/history`)
      .then((h) => alive && setHistory(h))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [projectId, order.id]);

  async function patch(key: string, body: Record<string, unknown>) {
    setBusy(key);
    setError(null);
    try {
      const { order: updated } = await api<{ order: Order }>(`/api/boutique/${projectId}/orders/${order.id}`, { method: "PATCH", body });
      setOrder(updated);
      setCustomer(updated.customer);
      setEditing(false);
      if (body.blockPhone !== undefined && history) setHistory({ ...history, blocked: Boolean(body.blockPhone) });
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const summary = order.items.map((i) => `${i.quantity} × ${i.name}${Object.keys(i.options).length ? ` (${Object.values(i.options).join(", ")})` : ""}`).join(", ");
  const confirmText = `Bonjour ${order.customer.name.split(" ")[0]}, ici ${siteName}. Nous avons bien reçu votre commande n° ${order.number} : ${summary}, total ${m(order.total)}. Pouvez-vous nous confirmer l'adresse et le moment de livraison qui vous conviennent ?`;

  return (
    <div className="grid gap-5 border-t border-line bg-paper/60 p-4 md:grid-cols-2">
      <div className="flex flex-col gap-3">
        <h3 className="font-semibold">Articles</h3>
        <ul className="flex flex-col gap-1 text-sm">
          {order.items.map((i, n) => (
            <li key={n} className="flex justify-between gap-3">
              <span>
                {i.quantity} × {i.name}
                {Object.keys(i.options).length > 0 && <span className="text-muted"> ({Object.entries(i.options).map(([k, v]) => `${k} : ${v}`).join(", ")})</span>}
                {i.offerLabel && <span className="text-muted"> — {i.offerLabel}</span>}
              </span>
              <span>{m(i.total)}</span>
            </li>
          ))}
        </ul>
        <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 border-t border-line pt-2 text-sm">
          <dt className="text-muted">Sous-total</dt>
          <dd className="text-right">{m(order.subtotal)}</dd>
          {order.discount > 0 && (
            <>
              <dt className="text-muted">Réduction {order.discountCode && `(${order.discountCode})`}</dt>
              <dd className="text-right">−{m(order.discount)}</dd>
            </>
          )}
          <dt className="text-muted">Livraison</dt>
          <dd className="text-right">{order.shipping ? m(order.shipping) : "offerte"}</dd>
          <dt className="font-semibold">Total à encaisser</dt>
          <dd className="text-right font-semibold">{m(order.total)}</dd>
        </dl>
        <h3 className="mt-2 font-semibold">Historique</h3>
        <ol className="flex flex-col gap-1 text-sm text-muted">
          {order.history.map((h, n) => (
            <li key={n}>
              {fmt.format(new Date(h.at))} — {ORDER_STATUS_LABELS[h.status]}
            </li>
          ))}
          <li>Source : {order.source === "site" ? "site" : "saisie manuelle"}</li>
        </ol>
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="font-semibold">Client</h3>
        {editing ? (
          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void patch("customer", { customer });
            }}
          >
            {(["name", "phone", "city", "address", "email"] as const).map((key) => (
              <Field key={key} label={{ name: "Nom", phone: "Téléphone", city: "Ville", address: "Adresse", email: "E-mail" }[key]} htmlFor={`c-${order.id}-${key}`}>
                <Input id={`c-${order.id}-${key}`} value={customer[key]} onChange={(e) => setCustomer({ ...customer, [key]: e.target.value })} className="h-10" />
              </Field>
            ))}
            <Field label="Note" htmlFor={`c-${order.id}-note`}>
              <Textarea id={`c-${order.id}-note`} rows={2} value={customer.note} onChange={(e) => setCustomer({ ...customer, note: e.target.value })} />
            </Field>
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={busy !== null}>
                Enregistrer
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
                Annuler
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col gap-1 text-sm">
            <p className="font-semibold">{order.customer.name}</p>
            <p>{order.customer.phone}</p>
            {order.customer.city && <p>{order.customer.city}</p>}
            {order.customer.address && <p>{order.customer.address}</p>}
            {order.customer.email && <p>{order.customer.email}</p>}
            {order.customer.note && <p className="text-muted">« {order.customer.note} »</p>}
            {Object.entries(order.customer.extra).map(([k, v]) => (
              <p key={k}>
                <span className="text-muted">{k} :</span> {v}
              </p>
            ))}
            {!readOnly && (
              <button type="button" className="self-start text-sm font-semibold text-indigo underline" onClick={() => setEditing(true)}>
                Modifier les informations
              </button>
            )}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <a href={`tel:${order.customer.phone.replace(/[^\d+]/g, "")}`} className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-white px-3 text-sm font-semibold">
            <Phone className="size-4" aria-hidden="true" /> Appeler
          </a>
          <a href={whatsappLink(order.customer.phone, dial, confirmText)} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#1f9d55] px-3 text-sm font-semibold text-white">
            <MessageCircle className="size-4" aria-hidden="true" /> WhatsApp
          </a>
        </div>
        {history && (
          <p className="text-sm">
            {history.total === 0 ? (
              <Badge>Premier achat</Badge>
            ) : (
              <>
                <Badge tone={history.refused > history.delivered ? "danger" : "success"}>
                  Déjà client : {history.delivered} livrée{history.delivered > 1 ? "s" : ""}, {history.refused} refusée{history.refused > 1 ? "s" : ""}
                </Badge>
                {history.open > 0 && <span className="ml-2 text-muted">{history.open} autre{history.open > 1 ? "s" : ""} en cours</span>}
              </>
            )}
            {history.blocked && <Badge tone="danger" className="ml-2">Numéro bloqué</Badge>}
          </p>
        )}
        {!readOnly && order.status === "pending" && (
          <div className="flex flex-col gap-2 rounded-xl border border-line bg-white p-3">
            <h3 className="font-semibold">Appel de confirmation</h3>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" disabled={busy !== null} onClick={() => void patch("unreachable", { call: { outcome: "unreachable", note } }).then(() => setNote(""))}>
                Injoignable
              </Button>
              <Input type="datetime-local" aria-label="Rappeler le" className="h-9 w-52" value={callbackAt} onChange={(e) => setCallbackAt(e.target.value)} />
              <Button
                size="sm"
                variant="secondary"
                disabled={busy !== null}
                onClick={() => void patch("callback", { call: { outcome: "callback", callbackAt: callbackAt ? new Date(callbackAt).toISOString() : null, note } }).then(() => setNote(""))}
              >
                À rappeler
              </Button>
            </div>
            {(order.confirmation?.attempts ?? 0) > 0 && <p className="text-xs text-muted">{order.confirmation.attempts} appel{(order.confirmation.attempts ?? 0) > 1 ? "s" : ""} sans confirmation.</p>}
          </div>
        )}
        {!readOnly && (
          <div className="grid gap-2 sm:grid-cols-2">
            {members.length > 1 && (
              <Field label="Responsable" htmlFor={`as-${order.id}`}>
                <Select id={`as-${order.id}`} className="h-10" value={order.assignee ?? ""} onChange={(e) => void patch("assignee", { assignee: e.target.value || null })}>
                  <option value="">Personne</option>
                  {members.map((mb) => (
                    <option key={mb.userId} value={mb.userId}>
                      {mb.name}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {couriers.length > 0 && (
              <Field label="Livreur" htmlFor={`co-${order.id}`}>
                <Select id={`co-${order.id}`} className="h-10" value={order.courierId ?? ""} onChange={(e) => void patch("courier", { courierId: e.target.value || null })}>
                  <option value="">Aucun</option>
                  {couriers.filter((c) => c.active || c.id === order.courierId).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          </div>
        )}
        {(order.notes?.length ?? 0) > 0 && (
          <ul className="flex flex-col gap-1 text-sm">
            {order.notes.map((n, i) => (
              <li key={i} className="rounded-lg bg-white px-2 py-1">
                <span className="text-muted">{fmt.format(new Date(n.at))} :</span> {n.text}
              </li>
            ))}
          </ul>
        )}
        {!readOnly && (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (note.trim()) void patch("note", { note }).then(() => setNote(""));
            }}
          >
            <Input aria-label="Note interne" placeholder="Note interne (ex. : livrer après 18 h)" className="h-9" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
            <Button size="sm" variant="secondary" type="submit" disabled={busy !== null || !note.trim()}>
              Noter
            </Button>
          </form>
        )}
        {!readOnly && (
          <>
            <h3 className="mt-2 font-semibold">Traitement</h3>
            <div className="flex flex-wrap gap-2">
              {NEXT_STEPS[order.status].map((s) => (
                <Button key={s} size="sm" variant={s === "cancelled" || s === "returned" ? "secondary" : "primary"} disabled={busy !== null} onClick={() => void patch(s, { status: s })}>
                  {busy === s && <Loader2 className="animate-spin" aria-hidden="true" />}
                  {ACTION_LABEL[s]}
                </Button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={order.paid} disabled={busy !== null} onChange={(e) => void patch("paid", { paid: e.target.checked })} />
              Paiement encaissé
            </label>
            {(order.status === "cancelled" || order.status === "returned") && <p className="text-xs text-muted">Le stock des articles a été remis en vente.</p>}
            {history && (
              <button type="button" className="self-start text-sm text-danger underline" disabled={busy !== null} onClick={() => void patch("block", { blockPhone: !history.blocked })}>
                {history.blocked ? "Débloquer ce numéro" : "Bloquer ce numéro (fausses commandes)"}
              </button>
            )}
          </>
        )}
        {error && <Alert tone="danger">{error}</Alert>}
      </div>
    </div>
  );
}

/** Saisie d'une commande reçue par téléphone, WhatsApp ou en magasin. */
export function ManualOrder({ projectId, currency, products }: { projectId: string; currency: string; products: Product[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<{ productId: string; quantity: number; options: Record<string, string> }[]>([]);
  const [customer, setCustomer] = useState({ name: "", phone: "", city: "", address: "", email: "", note: "" });
  const [shipping, setShipping] = useState<number | null>(null);
  const [status, setStatus] = useState<OrderStatus>("confirmed");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return (
      <Button type="button" onClick={() => setOpen(true)} disabled={!products.length} title={products.length ? undefined : "Ajoutez d'abord un produit"}>
        <Plus aria-hidden="true" /> Saisir une commande
      </Button>
    );
  }

  const add = () => products[0] && setLines([...lines, { productId: products[0].id, quantity: 1, options: {} }]);
  const subtotal = lines.reduce((s, l) => {
    const p = products.find((x) => x.id === l.productId);
    if (!p) return s;
    return s + (p.offers.find((o) => o.quantity === l.quantity)?.price ?? p.price * l.quantity);
  }, 0);

  return (
    <form
      className="flex w-full flex-col gap-4 rounded-2xl border border-line bg-white p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await api(`/api/boutique/${projectId}/orders`, { body: { items: lines, customer, shipping, status, discountCode: code } });
          setOpen(false);
          setLines([]);
          router.refresh();
        } catch (err) {
          setError(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2 className="text-lg font-semibold">Nouvelle commande (saisie manuelle)</h2>
      <div className="flex flex-col gap-2">
        {lines.map((line, i) => {
          const product = products.find((p) => p.id === line.productId);
          return (
            <div key={i} className="flex flex-wrap items-end gap-2 rounded-xl border border-line p-3">
              <Field label="Produit" htmlFor={`mo-p-${i}`}>
                <Select id={`mo-p-${i}`} value={line.productId} onChange={(e) => setLines(lines.map((l, j) => (j === i ? { ...l, productId: e.target.value, options: {} } : l)))}>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {money(p.price, currency)}
                      {p.stock !== null ? ` (${p.stock} en stock)` : ""}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Quantité" htmlFor={`mo-q-${i}`}>
                <Input id={`mo-q-${i}`} inputMode="numeric" className="w-20" value={line.quantity} onChange={(e) => setLines(lines.map((l, j) => (j === i ? { ...l, quantity: Math.max(1, Math.min(1000, Number(e.target.value.replace(/\D/g, "")) || 1)) } : l)))} />
              </Field>
              {product?.options.map((opt) => (
                <Field key={opt.name} label={opt.name} htmlFor={`mo-o-${i}-${opt.name}`}>
                  <Select id={`mo-o-${i}-${opt.name}`} value={line.options[opt.name] ?? ""} onChange={(e) => setLines(lines.map((l, j) => (j === i ? { ...l, options: { ...l.options, [opt.name]: e.target.value } } : l)))}>
                    <option value="">Choisir…</option>
                    {opt.values.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </Select>
                </Field>
              ))}
              <Button type="button" variant="ghost" size="icon" className="text-danger" aria-label="Retirer l'article" onClick={() => setLines(lines.filter((_, j) => j !== i))}>
                <Trash2 aria-hidden="true" />
              </Button>
            </div>
          );
        })}
        <Button type="button" variant="secondary" size="sm" className="self-start" onClick={add}>
          <Plus aria-hidden="true" /> Ajouter un article
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {(["name", "phone", "city", "address", "email"] as const).map((key) => (
          <Field key={key} label={{ name: "Nom du client", phone: "Téléphone", city: "Ville / zone", address: "Adresse", email: "E-mail (facultatif)" }[key]} htmlFor={`mo-${key}`}>
            <Input id={`mo-${key}`} required={key === "name" || key === "phone"} value={customer[key]} onChange={(e) => setCustomer({ ...customer, [key]: e.target.value })} />
          </Field>
        ))}
        <Field label="Note" htmlFor="mo-note">
          <Input id="mo-note" value={customer.note} onChange={(e) => setCustomer({ ...customer, note: e.target.value })} />
        </Field>
        <Field label="Frais de livraison" htmlFor="mo-ship" hint="Vide : calculés selon vos réglages de livraison.">
          <MoneyInput id="mo-ship" value={shipping} currency={currency} allowEmpty onChange={setShipping} />
        </Field>
        <Field label="Code promo (facultatif)" htmlFor="mo-code">
          <Input id="mo-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
        </Field>
        <Field label="Statut" htmlFor="mo-status">
          <Select id="mo-status" value={status} onChange={(e) => setStatus(e.target.value as OrderStatus)}>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {ORDER_STATUS_LABELS[s]}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <p className="text-sm text-muted">Sous-total indicatif : {money(subtotal, currency)} (total final calculé à l&apos;enregistrement).</p>
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="flex gap-2">
        <Button type="submit" disabled={busy || !lines.length}>
          {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
          Enregistrer la commande
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Annuler
        </Button>
      </div>
    </form>
  );
}
