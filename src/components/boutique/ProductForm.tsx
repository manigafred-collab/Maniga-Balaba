"use client";

import { ArrowDown, ArrowUp, ImagePlus, Loader2, Plus, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { slugify } from "@/commerce/settings";
import { api, errorMessage } from "@/components/studio/api";
import { Alert, Button, Field, Input, Select, Textarea } from "@/components/ui";
import type { Product } from "@/server/db/types";
import { MoneyInput, SaveButton, Section, money } from "./common";

export type Draft = Pick<Product, "name" | "slug" | "description" | "price" | "compareAtPrice" | "images" | "options" | "offers" | "stock" | "status" | "category">;

const EMPTY: Draft = { name: "", slug: "", description: "", price: 0, compareAtPrice: null, images: [], options: [], offers: [], stock: null, status: "active", category: "" };
const ACCEPT = "image/png,image/jpeg,image/webp,image/gif";

/** Création et modification d'une fiche produit. */
export function ProductForm({ projectId, currency, product, initial, siteUrl, readOnly }: { projectId: string; currency: string; product?: Product; initial?: Partial<Draft>; siteUrl: string | null; readOnly: boolean }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(product ? { ...product } : { ...EMPTY, ...initial, ...(initial?.name ? { slug: slugify(initial.name) } : {}) });
  const [slugTouched, setSlugTouched] = useState(Boolean(product));
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<Draft>) => {
    setSaved(false);
    setDraft((d) => ({ ...d, ...patch }));
  };

  async function upload(files: FileList) {
    setError(null);
    setUploading(true);
    try {
      const urls: string[] = [];
      for (const file of [...files].slice(0, 10 - draft.images.length)) {
        if (file.size > 5 * 1024 * 1024) throw new Error(`${file.name} : image trop lourde (5 Mo maximum).`);
        const form = new FormData();
        form.set("file", file);
        form.set("projectId", projectId);
        const { asset } = await api<{ asset: { url: string } }>("/api/assets", { form });
        urls.push(asset.url);
      }
      set({ images: [...draft.images, ...urls] });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = { ...draft, slug: draft.slug || undefined };
      if (product) {
        const { product: updated } = await api<{ product: Product }>(`/api/boutique/${projectId}/products/${product.id}`, { method: "PUT", body });
        setDraft({ ...updated });
        setSaved(true);
        router.refresh();
      } else {
        const { product: created } = await api<{ product: Product }>(`/api/boutique/${projectId}/products`, { body });
        router.push(`/app/boutique/${projectId}/produits/${created.id}?cree=1`);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const move = <T,>(list: T[], i: number, by: number) => {
    const next = [...list];
    const [item] = next.splice(i, 1);
    next.splice(Math.max(0, Math.min(next.length, i + by)), 0, item);
    return next;
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <fieldset disabled={readOnly} className="flex flex-col gap-5">
        <Section title="Informations">
          <Field label="Nom du produit" htmlFor="p-name">
            <Input
              id="p-name"
              value={draft.name}
              maxLength={120}
              required
              onChange={(e) => set({ name: e.target.value, ...(slugTouched ? {} : { slug: slugify(e.target.value) }) })}
            />
          </Field>
          <Field label="Description" htmlFor="p-desc" hint="Matière, dimensions, entretien, ce qui est inclus. Une ligne vide sépare les paragraphes.">
            <Textarea id="p-desc" rows={7} maxLength={5000} value={draft.description} onChange={(e) => set({ description: e.target.value })} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Catégorie (facultatif)" htmlFor="p-cat" hint="Sert à filtrer les produits affichés dans une section du site.">
              <Input id="p-cat" value={draft.category} maxLength={60} onChange={(e) => set({ category: e.target.value })} placeholder="Sacs, chaussures, bijoux…" />
            </Field>
            <Field label="Adresse de la page" htmlFor="p-slug" hint={siteUrl ? `${siteUrl}/produit/${draft.slug || "…"}` : `…/produit/${draft.slug || "…"}`}>
              <Input
                id="p-slug"
                value={draft.slug}
                maxLength={80}
                onChange={(e) => {
                  setSlugTouched(true);
                  set({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") });
                }}
              />
            </Field>
          </div>
        </Section>

        <Section title="Photos" description="La première photo est l'image principale. Jusqu'à 10 photos, 5 Mo chacune. N'utilisez que des photos dont vous avez les droits.">
          <div className="flex flex-wrap gap-3">
            {draft.images.map((src, i) => (
              <div key={src + i} className="relative flex w-28 flex-col gap-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="aspect-square w-28 rounded-xl border border-line object-cover" />
                <div className="flex justify-between">
                  <button type="button" aria-label="Avancer la photo" className="rounded p-1 hover:bg-ink/5 disabled:opacity-30" disabled={i === 0} onClick={() => set({ images: move(draft.images, i, -1) })}>
                    <ArrowUp className="size-4 -rotate-90" aria-hidden="true" />
                  </button>
                  <button type="button" aria-label="Retirer la photo" className="rounded p-1 text-danger hover:bg-danger-soft" onClick={() => set({ images: draft.images.filter((_, j) => j !== i) })}>
                    <X className="size-4" aria-hidden="true" />
                  </button>
                  <button type="button" aria-label="Reculer la photo" className="rounded p-1 hover:bg-ink/5 disabled:opacity-30" disabled={i === draft.images.length - 1} onClick={() => set({ images: move(draft.images, i, 1) })}>
                    <ArrowDown className="size-4 -rotate-90" aria-hidden="true" />
                  </button>
                </div>
                {i === 0 && <span className="absolute left-1.5 top-1.5 rounded-full bg-ink/80 px-2 py-0.5 text-[11px] font-semibold text-white">Principale</span>}
              </div>
            ))}
            {draft.images.length < 10 && (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="flex aspect-square w-28 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-line text-sm text-muted hover:border-indigo hover:text-indigo"
              >
                {uploading ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : <ImagePlus className="size-5" aria-hidden="true" />}
                Ajouter
              </button>
            )}
            <input ref={fileRef} type="file" accept={ACCEPT} multiple className="hidden" onChange={(e) => e.target.files?.length && void upload(e.target.files)} />
          </div>
        </Section>

        <Section title="Prix et stock">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Prix de vente" htmlFor="p-price">
              <MoneyInput id="p-price" value={draft.price} currency={currency} onChange={(v) => set({ price: v ?? 0 })} />
            </Field>
            <Field label="Prix barré (facultatif)" htmlFor="p-compare" hint="Ancien prix réellement pratiqué. Laissez vide s'il n'y en a pas.">
              <MoneyInput id="p-compare" value={draft.compareAtPrice} currency={currency} allowEmpty onChange={(v) => set({ compareAtPrice: v })} />
            </Field>
            <Field label="Stock" htmlFor="p-stock" hint="Laissez vide pour ne pas suivre le stock. À 0, le produit s'affiche « épuisé ».">
              <Input
                id="p-stock"
                inputMode="numeric"
                value={draft.stock ?? ""}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, "");
                  set({ stock: v === "" ? null : Math.min(10_000_000, Number(v)) });
                }}
              />
            </Field>
            <Field label="Visibilité" htmlFor="p-status">
              <Select id="p-status" value={draft.status} onChange={(e) => set({ status: e.target.value as Draft["status"] })}>
                <option value="active">En vente sur le site</option>
                <option value="draft">Brouillon (masqué)</option>
              </Select>
            </Field>
          </div>
        </Section>

        <Section
          title="Variantes"
          description="Taille, couleur, pointure… Le client devra choisir une valeur pour chaque option."
          actions={
            draft.options.length < 3 && (
              <Button type="button" variant="secondary" size="sm" onClick={() => set({ options: [...draft.options, { name: "", values: [] }] })}>
                <Plus aria-hidden="true" /> Ajouter une option
              </Button>
            )
          }
        >
          {draft.options.length === 0 && <p className="text-sm text-muted">Aucune variante.</p>}
          {draft.options.map((option, i) => (
            <div key={i} className="grid gap-3 rounded-xl border border-line p-3 sm:grid-cols-[180px_1fr_auto]">
              <Field label="Option" htmlFor={`opt-${i}`}>
                <Input id={`opt-${i}`} value={option.name} maxLength={40} placeholder="Couleur" onChange={(e) => set({ options: draft.options.map((o, j) => (j === i ? { ...o, name: e.target.value } : o)) })} />
              </Field>
              <Field label="Valeurs, séparées par des virgules" htmlFor={`optv-${i}`}>
                <Input
                  id={`optv-${i}`}
                  defaultValue={option.values.join(", ")}
                  placeholder="Noir, Camel, Bordeaux"
                  onBlur={(e) => set({ options: draft.options.map((o, j) => (j === i ? { ...o, values: [...new Set(e.target.value.split(",").map((v) => v.trim()).filter(Boolean))].slice(0, 30) } : o)) })}
                />
              </Field>
              <Button type="button" variant="ghost" size="icon" className="self-end text-danger" aria-label="Retirer l'option" onClick={() => set({ options: draft.options.filter((_, j) => j !== i) })}>
                <Trash2 aria-hidden="true" />
              </Button>
            </div>
          ))}
        </Section>

        <Section
          title="Offres par quantité"
          description="Un prix pour un lot : « 2 sacs pour 27 000 ». Le client choisit l'offre dans le formulaire de commande."
          actions={
            draft.offers.length < 5 && (
              <Button type="button" variant="secondary" size="sm" onClick={() => set({ offers: [...draft.offers, { quantity: (draft.offers.at(-1)?.quantity ?? 1) + 1, price: draft.price * ((draft.offers.at(-1)?.quantity ?? 1) + 1), label: "" }] })}>
                <Plus aria-hidden="true" /> Ajouter une offre
              </Button>
            )
          }
        >
          {draft.offers.length === 0 && <p className="text-sm text-muted">Aucune offre : le prix unitaire s&apos;applique à toutes les quantités.</p>}
          {draft.offers.map((offer, i) => (
            <div key={i} className="grid gap-3 rounded-xl border border-line p-3 sm:grid-cols-[110px_1fr_1fr_auto]">
              <Field label="Quantité" htmlFor={`off-q-${i}`}>
                <Input id={`off-q-${i}`} inputMode="numeric" value={offer.quantity} onChange={(e) => set({ offers: draft.offers.map((o, j) => (j === i ? { ...o, quantity: Math.min(100, Math.max(2, Number(e.target.value.replace(/\D/g, "")) || 2)) } : o)) })} />
              </Field>
              <Field label="Prix total du lot" htmlFor={`off-p-${i}`} hint={draft.price ? `Au lieu de ${money(draft.price * offer.quantity, currency)}` : undefined}>
                <MoneyInput id={`off-p-${i}`} value={offer.price} currency={currency} onChange={(v) => set({ offers: draft.offers.map((o, j) => (j === i ? { ...o, price: v ?? 0 } : o)) })} />
              </Field>
              <Field label="Libellé (facultatif)" htmlFor={`off-l-${i}`}>
                <Input id={`off-l-${i}`} value={offer.label} maxLength={60} placeholder={`Lot de ${offer.quantity}`} onChange={(e) => set({ offers: draft.offers.map((o, j) => (j === i ? { ...o, label: e.target.value } : o)) })} />
              </Field>
              <Button type="button" variant="ghost" size="icon" className="self-end text-danger" aria-label="Retirer l'offre" onClick={() => set({ offers: draft.offers.filter((_, j) => j !== i) })}>
                <Trash2 aria-hidden="true" />
              </Button>
            </div>
          ))}
        </Section>
      </fieldset>

      {error && <Alert tone="danger">{error}</Alert>}
      {saved && <Alert tone="success">Produit enregistré. Les modifications sont visibles immédiatement sur le site publié.</Alert>}
      {!readOnly && (
        <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-line bg-paper/95 py-3 backdrop-blur">
          <SaveButton busy={busy}>{product ? "Enregistrer le produit" : "Créer le produit"}</SaveButton>
          <Button type="button" variant="ghost" onClick={() => router.push(`/app/boutique/${projectId}/produits`)}>
            Retour à la liste
          </Button>
        </div>
      )}
    </form>
  );
}
