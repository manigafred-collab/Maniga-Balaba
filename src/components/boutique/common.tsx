"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { CURRENCIES, formatMoney, fromMinor, toMinor } from "@/commerce/money";
import { ORDER_STATUS_LABELS } from "@/commerce/status";
import { Badge, Button, Input } from "@/components/ui";
import type { OrderStatus } from "@/server/db/types";

// Éléments partagés de l'espace boutique.

export function money(amount: number, currency: string): string {
  return formatMoney(amount, currency);
}

export function currencySymbol(currency: string): string {
  const parts = new Intl.NumberFormat("fr-FR", { style: "currency", currency }).formatToParts(0);
  return parts.find((p) => p.type === "currency")?.value ?? currency;
}

/** Champ de montant : l'utilisateur saisit « 12 500 » ou « 12,50 », la valeur est un entier en plus petite unité. */
export function MoneyInput({
  id,
  value,
  currency,
  onChange,
  allowEmpty = false,
  disabled,
  placeholder,
}: {
  id: string;
  value: number | null;
  currency: string;
  onChange: (value: number | null) => void;
  allowEmpty?: boolean;
  disabled?: boolean;
  placeholder?: string;
}) {
  const [text, setText] = useState(value === null ? "" : fromMinor(value, currency).replace(".", ","));
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    // Valeur changée de l'extérieur (réinitialisation, autre monnaie).
    const parsed = toMinor(text, currency);
    if (parsed !== value) setText(value === null ? "" : fromMinor(value, currency).replace(".", ","));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, currency]);
  return (
    <div className="relative">
      <Input
        id={id}
        inputMode="decimal"
        autoComplete="off"
        value={text}
        disabled={disabled}
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
        className={invalid ? "border-danger pr-16" : "pr-16"}
        onChange={(e) => {
          const next = e.target.value;
          setText(next);
          if (next.trim() === "") {
            setInvalid(!allowEmpty);
            if (allowEmpty) onChange(null);
            return;
          }
          const parsed = toMinor(next, currency);
          setInvalid(parsed === null);
          if (parsed !== null) onChange(parsed);
        }}
      />
      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted">{currencySymbol(currency)}</span>
    </div>
  );
}

const STATUS_TONE: Record<OrderStatus, "neutral" | "indigo" | "success" | "warning" | "danger"> = {
  pending: "warning",
  confirmed: "indigo",
  shipped: "indigo",
  delivered: "success",
  cancelled: "danger",
  returned: "neutral",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{ORDER_STATUS_LABELS[status]}</Badge>;
}

export function SaveButton({ busy, dirty, children = "Enregistrer" }: { busy: boolean; dirty?: boolean; children?: ReactNode }) {
  return (
    <Button type="submit" disabled={busy || dirty === false}>
      {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
      {children}
    </Button>
  );
}

export function Section({ title, description, children, actions }: { title: string; description?: ReactNode; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex max-w-2xl flex-col gap-1">
          <h2 className="text-lg font-semibold">{title}</h2>
          {description && <p className="text-sm text-muted">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export const CURRENCY_OPTIONS = Object.entries(CURRENCIES).map(([code, c]) => ({ code, label: `${c.label} (${code})` }));

/** Lien WhatsApp vers un client, avec message prérempli. */
export function whatsappLink(phone: string, dial: string, text: string): string {
  let digits = phone.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  else if (digits.startsWith("00")) digits = digits.slice(2);
  else if (!digits.startsWith(dial) || digits.length < 11) digits = `${dial}${digits}`;
  return `https://wa.me/${digits.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}
