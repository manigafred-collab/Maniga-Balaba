"use client";

import { useMemo, useRef, useState } from "react";
import type { PublicProduct, ShopConfig } from "@/commerce/catalog";
import { formatMoney, toDecimal } from "@/commerce/money";
import { metaCookies, track } from "./tracking";

// Formulaire de commande d'une page produit (paiement à la livraison). Les
// montants affichés sont indicatifs : le serveur recalcule tout à la validation.

type Result = { number: number; total: number; currency: string; eventId: string; message: string; trackPurchase: boolean };

const input =
  "h-12 w-full rounded-[calc(var(--radius)*0.6)] border border-[var(--s-line)] bg-[var(--c-bg)] px-3 text-[16px] text-[var(--c-text)] outline-none focus:border-[var(--c-primary)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--c-primary)_25%,transparent)]";

export function OrderForm({ product, shop, live, whatsapp, siteName }: { product: PublicProduct; shop: ShopConfig; live: boolean; whatsapp: string; siteName: string }) {
  const form = shop.orderForm;
  const money = (v: number) => formatMoney(v, shop.currency);
  const [options, setOptions] = useState<Record<string, string>>(() => Object.fromEntries(product.options.map((o) => [o.name, o.values.length === 1 ? o.values[0] : ""])));
  const [quantity, setQuantity] = useState(1);
  const [values, setValues] = useState<Record<string, string>>({});
  const [code, setCode] = useState("");
  const [discount, setDiscount] = useState<{ code: string; amount: number } | null>(null);
  const [codeMessage, setCodeMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<Result | null>(null);
  const started = useRef(false);
  const honeypot = useRef<HTMLInputElement>(null);

  const zones = shop.shipping.mode === "zones" ? shop.shipping.zones : null;
  const fields = useMemo(() => {
    const enabled = form.fields.filter((f) => f.enabled || f.id === "name" || f.id === "phone");
    if (zones && !enabled.some((f) => f.id === "city")) enabled.push({ id: "city", label: "Zone de livraison", type: "select", required: true, enabled: true, placeholder: "", options: [] });
    return enabled;
  }, [form.fields, zones]);

  const offer = product.offers.find((o) => o.quantity === quantity);
  const subtotal = offer ? offer.price : product.price * quantity;
  const discountAmount = discount ? Math.min(discount.amount, subtotal) : 0;
  const city = values.city ?? "";
  const zone = zones?.find((z) => z.name.toLowerCase() === city.trim().toLowerCase());
  const afterDiscount = subtotal - discountAmount;
  const shipping =
    shop.shipping.freeAbove !== null && afterDiscount >= shop.shipping.freeAbove ? 0 : shop.shipping.mode === "flat" ? shop.shipping.flatFee : shop.shipping.mode === "zones" ? (zone?.fee ?? null) : 0;
  const total = afterDiscount + (shipping ?? 0);

  function begin() {
    if (started.current || !live) return;
    started.current = true;
    track("InitiateCheckout", { value: toDecimal(subtotal, shop.currency), currency: shop.currency, contentId: product.id, contentName: product.name, quantity });
  }

  async function applyCode() {
    setCodeMessage(null);
    if (!code.trim()) return;
    if (!live) return setCodeMessage("Les codes promo fonctionnent sur le site publié.");
    try {
      const res = await fetch(`/api/sites/${shop.projectId}/discount`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, subtotal }) });
      const data = (await res.json()) as { amount?: number; problem?: string | null; error?: string };
      if (!res.ok || data.problem) {
        setDiscount(null);
        setCodeMessage(data.problem ?? data.error ?? "Code promo refusé.");
      } else {
        setDiscount({ code: code.trim().toUpperCase(), amount: data.amount ?? 0 });
        setCodeMessage(`Code appliqué : −${money(data.amount ?? 0)}`);
      }
    } catch {
      setCodeMessage("Vérification impossible. Réessayez.");
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    if (!live) return setError("Aperçu : les commandes sont possibles une fois le site publié.");
    const missing = product.options.find((o) => !options[o.name]);
    if (missing) return setError(`Choisissez : ${missing.name.toLowerCase()}.`);
    setBusy(true);
    try {
      const res = await fetch(`/api/sites/${shop.projectId}/orders`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          items: [{ productId: product.id, quantity, options }],
          fields: values,
          discountCode: discount?.code ?? "",
          website: honeypot.current?.value ?? "",
          page: window.location.href.slice(0, 500),
          ...metaCookies(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as Result & { error?: string; details?: { fields?: Record<string, string> } };
      if (!res.ok) {
        setError(data.error ?? "La commande n'a pas pu être enregistrée. Réessayez.");
        setFieldErrors(data.details?.fields ?? {});
        return;
      }
      setDone(data);
      if (data.trackPurchase) track("Purchase", { value: toDecimal(data.total, data.currency), currency: data.currency, contentId: product.id, contentName: product.name, quantity }, data.eventId);
    } catch {
      setError("Connexion impossible. Vérifiez votre accès à Internet puis réessayez.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="flex flex-col gap-3 rounded-[var(--radius)] border-2 border-[var(--c-primary)] p-5" role="status">
        <p className="[font-family:var(--font-heading)] text-xl font-semibold">Commande n° {done.number} enregistrée</p>
        <p>{done.message}</p>
        <p className="text-[var(--s-muted)]">Total à régler : {formatMoney(done.total, done.currency)}</p>
      </div>
    );
  }

  const whatsappText = `Bonjour ${siteName}, je souhaite commander : ${quantity} × ${product.name}${Object.values(options).filter(Boolean).length ? ` (${Object.values(options).filter(Boolean).join(", ")})` : ""}.`;

  return (
    <form onSubmit={submit} onFocus={begin} className="flex flex-col gap-4 rounded-[var(--radius)] border border-[var(--s-line)] bg-[var(--c-surface)] p-5" noValidate>
      {(form.title || form.subtitle) && (
        <div className="flex flex-col gap-1">
          {form.title && <h2 className="[font-family:var(--font-heading)] text-xl font-semibold">{form.title}</h2>}
          {form.subtitle && <p className="text-sm text-[var(--s-muted)]">{form.subtitle}</p>}
        </div>
      )}

      {product.options.map((o) => (
        <fieldset key={o.name} className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold">{o.name}</legend>
          <div className="flex flex-wrap gap-2">
            {o.values.map((v) => (
              <label key={v} className={`cursor-pointer rounded-[calc(var(--radius)*0.6)] border px-3 py-2 text-sm ${options[o.name] === v ? "border-[var(--c-primary)] bg-[var(--c-primary)] text-[var(--c-on-primary)]" : "border-[var(--s-line)] bg-[var(--c-bg)]"}`}>
                <input type="radio" name={`opt-${o.name}`} value={v} checked={options[o.name] === v} onChange={() => setOptions({ ...options, [o.name]: v })} className="sr-only" />
                {v}
              </label>
            ))}
          </div>
        </fieldset>
      ))}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">Quantité</legend>
        {product.offers.length > 0 && (
          <div className="flex flex-col gap-2">
            {[{ quantity: 1, price: product.price, label: "" }, ...product.offers].map((o) => (
              <label key={o.quantity} className={`flex cursor-pointer items-center justify-between gap-3 rounded-[calc(var(--radius)*0.6)] border px-3 py-2.5 ${quantity === o.quantity ? "border-[var(--c-primary)] ring-1 ring-[var(--c-primary)]" : "border-[var(--s-line)]"} bg-[var(--c-bg)]`}>
                <span className="flex items-center gap-2">
                  <input type="radio" name="offer" checked={quantity === o.quantity} onChange={() => setQuantity(o.quantity)} />
                  <span>{o.quantity === 1 ? "1 article" : o.label || `${o.quantity} articles`}</span>
                </span>
                <span className="font-semibold">
                  {money(o.price)}
                  {o.quantity > 1 && o.price < product.price * o.quantity && <span className="ml-2 text-xs font-normal text-[var(--s-muted)] line-through">{money(product.price * o.quantity)}</span>}
                </span>
              </label>
            ))}
          </div>
        )}
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Diminuer la quantité" className="size-11 rounded-[calc(var(--radius)*0.6)] border border-[var(--s-line)] bg-[var(--c-bg)] text-lg" onClick={() => setQuantity(Math.max(1, quantity - 1))}>
            −
          </button>
          <input aria-label="Quantité" inputMode="numeric" className={`${input} w-20 text-center`} value={quantity} onChange={(e) => setQuantity(Math.max(1, Math.min(100, Number(e.target.value.replace(/\D/g, "")) || 1)))} />
          <button type="button" aria-label="Augmenter la quantité" className="size-11 rounded-[calc(var(--radius)*0.6)] border border-[var(--s-line)] bg-[var(--c-bg)] text-lg" onClick={() => setQuantity(Math.min(100, quantity + 1))}>
            +
          </button>
        </div>
      </fieldset>

      {fields.map((f) => {
        const id = `of-${f.id}`;
        const required = f.required || f.id === "name" || f.id === "phone" || (f.id === "city" && zones !== null);
        const common = {
          id,
          name: f.id,
          required,
          value: values[f.id] ?? "",
          placeholder: f.placeholder || undefined,
          "aria-invalid": fieldErrors[f.id] ? true : undefined,
          onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setValues({ ...values, [f.id]: e.target.value }),
        };
        const choices = f.id === "city" && zones ? zones.map((z) => z.name) : f.options;
        return (
          <div key={f.id} className="flex flex-col gap-1.5">
            <label htmlFor={id} className="text-sm font-semibold">
              {f.label}
              {required ? " *" : ""}
            </label>
            {f.type === "textarea" ? (
              <textarea {...common} rows={3} className={`${input} h-auto py-2`} maxLength={1000} />
            ) : (f.type === "select" || (f.id === "city" && zones)) && choices.length ? (
              <select {...common} className={input}>
                <option value="">Choisir…</option>
                {choices.map((c) => (
                  <option key={c} value={c}>
                    {c}
                    {f.id === "city" && zones ? ` — ${money(zones.find((z) => z.name === c)?.fee ?? 0)}` : ""}
                  </option>
                ))}
              </select>
            ) : (
              <input {...common} type={f.type === "tel" ? "tel" : f.type === "email" ? "email" : "text"} autoComplete={f.id === "name" ? "name" : f.id === "phone" ? "tel" : f.id === "email" ? "email" : f.id === "address" ? "street-address" : f.id === "city" ? "address-level2" : "off"} className={input} maxLength={200} />
            )}
            {fieldErrors[f.id] && <span className="text-sm text-[#b42318]">{fieldErrors[f.id]}</span>}
          </div>
        );
      })}

      {/* Champ invisible : seuls les robots le remplissent. */}
      <input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />

      {form.discountField && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="of-code" className="text-sm font-semibold">
            Code promo
          </label>
          <div className="flex gap-2">
            <input id="of-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className={input} maxLength={30} autoComplete="off" />
            <button type="button" onClick={() => void applyCode()} className="shrink-0 rounded-[calc(var(--radius)*0.6)] border border-[var(--s-line)] bg-[var(--c-bg)] px-4 font-semibold">
              Appliquer
            </button>
          </div>
          {codeMessage && <span className="text-sm text-[var(--s-muted)]">{codeMessage}</span>}
        </div>
      )}

      <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 border-t border-[var(--s-line)] pt-3 text-sm">
        <dt className="text-[var(--s-muted)]">Produits</dt>
        <dd className="text-right">{money(subtotal)}</dd>
        {discountAmount > 0 && (
          <>
            <dt className="text-[var(--s-muted)]">Réduction</dt>
            <dd className="text-right">−{money(discountAmount)}</dd>
          </>
        )}
        <dt className="text-[var(--s-muted)]">Livraison</dt>
        <dd className="text-right">{shipping === null ? "selon la zone" : shipping === 0 ? "offerte" : money(shipping)}</dd>
        <dt className="text-base font-semibold">Total</dt>
        <dd className="text-right text-base font-semibold">{money(total)}</dd>
      </dl>
      {shop.shipping.note && <p className="text-sm text-[var(--s-muted)]">{shop.shipping.note}</p>}

      {error && (
        <p role="alert" className="rounded-[calc(var(--radius)*0.6)] bg-[#fde9e7] px-3 py-2 text-sm text-[#b42318]">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy || !product.available}
        className="h-13 min-h-12 rounded-[var(--radius)] bg-[var(--c-primary)] px-5 text-[17px] font-semibold text-[var(--c-on-primary)] transition-opacity disabled:opacity-60"
      >
        {!product.available ? "Épuisé" : busy ? "Envoi…" : `${form.submitLabel} · ${money(total)}`}
      </button>
      {form.whatsappButton && whatsapp && product.available && (
        <a
          href={live ? `https://wa.me/${whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(whatsappText)}` : "#"}
          target={live ? "_blank" : undefined}
          rel="noopener noreferrer"
          className="flex h-12 items-center justify-center rounded-[var(--radius)] border border-[#1f9d55] font-semibold text-[#1f9d55]"
        >
          Commander sur WhatsApp
        </a>
      )}
    </form>
  );
}
