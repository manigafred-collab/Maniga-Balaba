"use client";

import { ArrowDown, ArrowUp, Copy, Loader2, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorMessage } from "@/components/studio/api";
import { Alert, Badge, Button } from "@/components/ui";
import type { Product } from "@/server/db/types";
import { money } from "./common";

export function ProductList({ projectId, currency, products: initial, readOnly }: { projectId: string; currency: string; products: Product[]; readOnly: boolean }) {
  const router = useRouter();
  const [products, setProducts] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  async function move(index: number, by: number) {
    const next = [...products];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item);
    setProducts(next);
    await run(`move-${item.id}`, () => api(`/api/boutique/${projectId}/products/order`, { method: "PUT", body: { ids: next.map((p) => p.id) } }).then(() => undefined));
  }

  return (
    <div className="flex flex-col gap-3">
      {error && <Alert tone="danger">{error}</Alert>}
      <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
        {products.map((p, i) => (
          <li key={p.id} className="flex flex-wrap items-center gap-4 p-4">
            <div className="size-16 shrink-0 overflow-hidden rounded-xl border border-line bg-paper">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.images[0] ? <img src={p.images[0]} alt="" className="size-full object-cover" /> : null}
            </div>
            <div className="min-w-0 flex-1">
              <Link href={`/app/boutique/${projectId}/produits/${p.id}`} className="font-semibold hover:underline">
                {p.name}
              </Link>
              <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
                <span className="font-semibold text-ink">{money(p.price, currency)}</span>
                {p.compareAtPrice !== null && <span className="line-through">{money(p.compareAtPrice, currency)}</span>}
                {p.category && <span>· {p.category}</span>}
                {p.offers.length > 0 && <span>· {p.offers.length} offre{p.offers.length > 1 ? "s" : ""}</span>}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {p.status === "draft" ? <Badge>Brouillon</Badge> : p.stock === 0 ? <Badge tone="danger">Épuisé</Badge> : <Badge tone="success">En vente</Badge>}
              <span className="w-24 text-right text-sm text-muted">{p.stock === null ? "stock libre" : `${p.stock} en stock`}</span>
            </div>
            {!readOnly && (
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" aria-label="Monter" disabled={i === 0 || !!busy} onClick={() => void move(i, -1)}>
                  <ArrowUp aria-hidden="true" />
                </Button>
                <Button variant="ghost" size="icon" aria-label="Descendre" disabled={i === products.length - 1 || !!busy} onClick={() => void move(i, 1)}>
                  <ArrowDown aria-hidden="true" />
                </Button>
                <Link href={`/app/boutique/${projectId}/produits/${p.id}`} aria-label={`Modifier ${p.name}`} className="flex size-9 items-center justify-center rounded-xl hover:bg-ink/5">
                  <Pencil className="size-4" aria-hidden="true" />
                </Link>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Dupliquer ${p.name}`}
                  disabled={!!busy}
                  onClick={() =>
                    void run(`dup-${p.id}`, async () => {
                      const { product } = await api<{ product: Product }>(`/api/boutique/${projectId}/products/${p.id}/duplicate`, { method: "POST" });
                      setProducts((list) => [...list, product]);
                      router.refresh();
                    })
                  }
                >
                  {busy === `dup-${p.id}` ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Copy aria-hidden="true" />}
                </Button>
                {confirm === p.id ? (
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={!!busy}
                    onClick={() =>
                      void run(`del-${p.id}`, async () => {
                        await api(`/api/boutique/${projectId}/products/${p.id}`, { method: "DELETE" });
                        setProducts((list) => list.filter((x) => x.id !== p.id));
                        setConfirm(null);
                        router.refresh();
                      })
                    }
                  >
                    Confirmer la suppression
                  </Button>
                ) : (
                  <Button variant="ghost" size="icon" className="text-danger" aria-label={`Supprimer ${p.name}`} onClick={() => setConfirm(p.id)}>
                    <Trash2 aria-hidden="true" />
                  </Button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
