"use client";

import { Camera, Link2, Loader2, Sparkles } from "lucide-react";
import { useRef, useState } from "react";
import { api, errorMessage } from "@/components/studio/api";
import { Alert, Button, Field, Input, Textarea } from "@/components/ui";
import type { ProductDraft } from "@/server/services/product-ai";
import { money, Section } from "./common";
import { ProductForm } from "./ProductForm";

/** Création de fiche produit assistée : photo ou lien fournisseur, puis relecture complète avant enregistrement. */
export function ProductAI({ projectId, currency, siteUrl, simulated }: { projectId: string; currency: string; siteUrl: string | null; simulated: boolean }) {
  const [mode, setMode] = useState<"photo" | "link">("photo");
  const [note, setNote] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ProductDraft | null>(null);
  const [rights, setRights] = useState(false);
  const [imported, setImported] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function fromPhoto(file: File) {
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("note", note);
      const { draft } = await api<{ draft: ProductDraft }>(`/api/boutique/${projectId}/products/ai`, { form });
      setDraft(draft);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function fromLink(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { draft } = await api<{ draft: ProductDraft }>(`/api/boutique/${projectId}/products/ai`, { body: { link } });
      setDraft(draft);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function importImages() {
    if (!draft) return;
    setImporting(true);
    setError(null);
    try {
      const urls: string[] = [];
      for (const url of draft.sourceImages.slice(0, 6)) {
        const res = await api<{ url: string }>(`/api/boutique/${projectId}/products/import-image`, { body: { url, rights: true } }).catch(() => null);
        if (res) urls.push(res.url);
      }
      if (!urls.length) setError("Aucune photo n'a pu être importée (le site du fournisseur les protège peut-être). Ajoutez vos propres photos.");
      setImported(urls);
    } finally {
      setImporting(false);
    }
  }

  if (draft) {
    return (
      <div className="flex flex-col gap-4">
        <Alert tone={draft.simulated ? "warning" : "info"}>
          {draft.simulated
            ? "IA non disponible : un modèle de fiche a été préparé. Complétez-le avant d'enregistrer."
            : "Brouillon rédigé par l'IA. Relisez tout, complétez les passages entre crochets et fixez votre prix avant d'enregistrer."}
          {draft.sourcePrice !== null && <> Prix lu sur la page du fournisseur : {money(draft.sourcePrice, currency)} (prix d&apos;achat, à ne pas confondre avec votre prix de vente).</>}
        </Alert>
        {draft.sourceImages.length > 0 && imported.length === 0 && (
          <Section title="Photos du fournisseur" description="Ne les importez que si vous avez le droit de les utiliser (photos fournies par votre fournisseur pour la revente, par exemple).">
            <div className="flex flex-wrap gap-2">
              {draft.sourceImages.slice(0, 6).map((src) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} src={src} alt="" referrerPolicy="no-referrer" className="size-20 rounded-lg border border-line object-cover" />
              ))}
            </div>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} className="mt-1" />
              J&apos;ai le droit d&apos;utiliser ces photos pour vendre ce produit.
            </label>
            <div>
              <Button type="button" variant="secondary" disabled={!rights || importing} onClick={() => void importImages()}>
                {importing && <Loader2 className="animate-spin" aria-hidden="true" />}
                Importer les photos
              </Button>
            </div>
          </Section>
        )}
        <ProductForm
          key={imported.join("|")}
          projectId={projectId}
          currency={currency}
          siteUrl={siteUrl}
          readOnly={false}
          initial={{ name: draft.name, description: draft.description, category: draft.category, options: draft.options, images: [...draft.images, ...imported], price: 0 }}
        />
        {error && <Alert tone="danger">{error}</Alert>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {simulated && <Alert tone="warning">IA simulée sur ce serveur : vous obtiendrez un modèle de fiche à compléter.</Alert>}
      <div className="flex gap-2" role="tablist">
        <Button type="button" role="tab" aria-selected={mode === "photo"} variant={mode === "photo" ? "primary" : "secondary"} size="sm" onClick={() => setMode("photo")}>
          <Camera aria-hidden="true" /> À partir d&apos;une photo
        </Button>
        <Button type="button" role="tab" aria-selected={mode === "link"} variant={mode === "link" ? "primary" : "secondary"} size="sm" onClick={() => setMode("link")}>
          <Link2 aria-hidden="true" /> À partir d&apos;un lien fournisseur
        </Button>
      </div>
      {mode === "photo" ? (
        <Section title="Photo du produit" description="L'IA décrit ce qu'elle voit. Elle n'invente ni matière, ni dimensions, ni prix : elle laisse des crochets à compléter. Coût : 1 crédit.">
          <Field label="Précisions (facultatif)" htmlFor="ai-note" hint="Matière, tailles disponibles, usage… Ces informations seront reprises.">
            <Textarea id="ai-note" rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Sac en cuir de vachette, 3 couleurs : noir, camel, bordeaux" />
          </Field>
          <div>
            <Button type="button" disabled={busy} onClick={() => fileRef.current?.click()}>
              {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
              {busy ? "Rédaction en cours…" : "Choisir la photo et rédiger"}
            </Button>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => e.target.files?.[0] && void fromPhoto(e.target.files[0])} />
          </div>
        </Section>
      ) : (
        <Section title="Lien de la page fournisseur" description="La page est lue, puis l'IA rédige une description originale (jamais recopiée). Les photos ne sont importées que si vous en avez les droits. Coût : 1 crédit.">
          <form onSubmit={fromLink} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Field label="Adresse de la page" htmlFor="ai-link">
                <Input id="ai-link" type="url" required value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" />
              </Field>
            </div>
            <Button type="submit" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
              {busy ? "Lecture…" : "Lire et rédiger"}
            </Button>
          </form>
        </Section>
      )}
      {error && <Alert tone="danger">{error}</Alert>}
    </div>
  );
}
