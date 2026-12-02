"use client";

import { Check, Loader2, Sparkles, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Alert, Button, Field, Input, Select, Textarea } from "@/components/ui";
import type { ExpressEvent, ExpressMetrics, ExpressStage } from "@/engine/express/pipeline";
import { SiteRenderer } from "@/renderer/SiteRenderer";
import type { SiteConfig } from "@/site/schema";

interface SectorOption {
  id: string;
  label: string;
}

const STAGES: { id: ExpressStage; label: string }[] = [
  { id: "analyse", label: "Analyse de votre demande" },
  { id: "modele", label: "Choix du modèle et du style" },
  { id: "squelette", label: "Mise en page" },
  { id: "textes", label: "Rédaction des textes" },
  { id: "verification", label: "Vérifications finales" },
];

type StreamEvent = ExpressEvent | { type: "saved"; projectId: string } | { type: "error"; status?: number; message: string };

/** Lit un flux Server-Sent Events renvoyé par fetch. */
async function readEvents(response: Response, onEvent: (e: StreamEvent) => void) {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let index;
    while ((index = buffer.indexOf("\n\n")) >= 0) {
      const chunk = buffer.slice(0, index);
      buffer = buffer.slice(index + 2);
      const data = chunk
        .split("\n")
        .filter((l) => l.startsWith("data: "))
        .map((l) => l.slice(6))
        .join("");
      if (data) onEvent(JSON.parse(data) as StreamEvent);
    }
  }
}

export function Generator({ sectors, initialPrompt, initialSector, simulated }: { sectors: SectorOption[]; initialPrompt: string; initialSector: string; simulated: boolean }) {
  const router = useRouter();
  const [prompt, setPrompt] = useState(initialPrompt);
  const [sector, setSector] = useState(initialSector);
  const [name, setName] = useState("");
  const [style, setStyle] = useState<"minimal" | "premium">("minimal");
  const [logo, setLogo] = useState<{ src: string; alt: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState<Partial<Record<ExpressStage, number>>>({});
  const [current, setCurrent] = useState<ExpressStage | null>(null);
  const [preview, setPreview] = useState<SiteConfig | null>(null);
  const [metrics, setMetrics] = useState<ExpressMetrics | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [error, setError] = useState<{ message: string; status?: number } | null>(null);
  const started = useRef(0);
  const currentRef = useRef<ExpressStage | null>(null);

  async function uploadLogo(file: File) {
    setUploading(true);
    setError(null);
    const form = new FormData();
    form.set("file", file);
    try {
      const response = await fetch("/api/assets", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Téléversement impossible");
      setLogo({ src: data.asset.url, alt: `Logo ${name || ""}`.trim() });
    } catch (e) {
      setError({ message: e instanceof Error ? e.message : "Téléversement impossible" });
    } finally {
      setUploading(false);
    }
  }

  async function generate(event: React.FormEvent) {
    event.preventDefault();
    setRunning(true);
    setError(null);
    setDone({});
    setPreview(null);
    setMetrics(null);
    setProjectId(null);
    currentRef.current = null;
    started.current = performance.now();
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt, sector: sector || undefined, name: name || undefined, style, logo: logo ?? undefined }),
      });
      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => ({}));
        setError({ message: data.error ?? "La génération n'a pas pu démarrer.", status: response.status });
        return;
      }
      await readEvents(response, (e) => {
        if (e.type === "stage") {
          const previous = currentRef.current;
          const elapsed = Math.round(performance.now() - started.current);
          if (previous) setDone((d) => ({ ...d, [previous]: elapsed }));
          currentRef.current = e.stage;
          setCurrent(e.stage);
        } else if (e.type === "preview") {
          setPreview(e.site);
        } else if (e.type === "done") {
          setMetrics(e.metrics);
          setDone((d) => ({ ...d, verification: Math.round(performance.now() - started.current) }));
          currentRef.current = null;
          setCurrent(null);
        } else if (e.type === "saved") {
          setProjectId(e.projectId);
        } else if (e.type === "error") {
          setError({ message: e.message, status: "status" in e ? e.status : undefined });
        }
      });
    } catch {
      setError({ message: "La connexion a été interrompue. Si un site a été créé, il apparaît dans « Mes sites »." });
    } finally {
      setRunning(false);
    }
  }

  const page = preview?.pages[0];

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,420px)_1fr]">
      <form onSubmit={generate} className="flex flex-col gap-5">
        <Field label="Décrivez votre activité" htmlFor="prompt" hint="Métier, ville, ce que vous voulez mettre en avant, vos coordonnées si vous le souhaitez.">
          <Textarea
            id="prompt"
            rows={6}
            required
            minLength={10}
            maxLength={4000}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ex. : Je tiens un salon de coiffure à Abidjan, spécialisé dans les tresses et les soins naturels. Prise de rendez-vous par WhatsApp au 07 00 00 00 00."
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Secteur" htmlFor="sector">
            <Select id="sector" value={sector} onChange={(e) => setSector(e.target.value)}>
              <option value="">Détection automatique</option>
              {sectors.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Nom de l'entreprise" htmlFor="name">
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Facultatif" />
          </Field>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold">Style</legend>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["minimal", "Sobre", "Rapide, épuré"],
                ["premium", "Premium animé", "Apparitions en douceur"],
              ] as const
            ).map(([value, label, hint]) => (
              <label key={value} className={`flex cursor-pointer flex-col rounded-xl border-2 px-3 py-2.5 ${style === value ? "border-indigo bg-indigo-soft" : "border-line bg-white"}`}>
                <input type="radio" name="style" value={value} checked={style === value} onChange={() => setStyle(value)} className="sr-only" />
                <span className="font-semibold">{label}</span>
                <span className="text-xs text-muted">{hint}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold">Logo (facultatif)</span>
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-line bg-white px-4 py-3 text-sm text-muted hover:border-ink">
            <Upload aria-hidden="true" className="size-4" />
            {uploading ? "Téléversement…" : logo ? "Logo ajouté — cliquer pour le remplacer" : "PNG, JPEG ou WebP, 5 Mo maximum"}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={(e) => e.target.files?.[0] && uploadLogo(e.target.files[0])} />
          </label>
        </div>
        {error && (
          <Alert tone="danger">
            {error.message}{" "}
            {error.status === 402 && (
              <Link href="/app/abonnement" className="font-semibold underline">
                Voir les offres
              </Link>
            )}
          </Alert>
        )}
        <Button type="submit" size="lg" disabled={running || uploading}>
          {running ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Sparkles aria-hidden="true" />}
          {running ? "Génération en cours…" : "Générer mon site · 5 crédits"}
        </Button>
        {simulated && <p className="text-xs text-muted">IA simulée sur ce serveur : les textes viennent des modèles, sans rédaction par un modèle de langage.</p>}

        {(running || metrics) && (
          <ol aria-live="polite" className="flex flex-col gap-2 rounded-2xl border border-line bg-white p-4 text-sm">
            {STAGES.map((s) => {
              const finished = done[s.id] !== undefined;
              const active = current === s.id;
              return (
                <li key={s.id} className={`flex items-center justify-between gap-3 ${finished || active ? "text-ink" : "text-muted"}`}>
                  <span className="flex items-center gap-2">
                    {finished ? <Check aria-hidden="true" className="size-4 text-success" /> : active ? <Loader2 aria-hidden="true" className="size-4 animate-spin text-indigo" /> : <span className="size-4" />}
                    {s.label}
                  </span>
                  {finished && <span className="tabular-nums text-muted">{(done[s.id]! / 1000).toFixed(1)} s</span>}
                </li>
              );
            })}
          </ol>
        )}
        {metrics && (
          <Alert tone="success">
            Premier aperçu en {(metrics.firstPreviewMs / 1000).toFixed(1)} s, site complet en {(metrics.completeMs / 1000).toFixed(1)} s
            {metrics.degraded ? " (certains textes sont restés ceux du modèle : l'IA n'a pas répondu à temps)" : ""}.
            {projectId && (
              <>
                {" "}
                <button type="button" onClick={() => router.push(`/app/atelier/${projectId}`)} className="font-semibold underline">
                  Ouvrir dans l&apos;atelier
                </button>
              </>
            )}
          </Alert>
        )}
      </form>

      <section aria-label="Aperçu" className="min-w-0">
        <div className="sticky top-6 overflow-hidden rounded-2xl border border-line bg-white">
          <div className="flex items-center gap-1.5 border-b border-line px-4 py-2.5">
            <span className="size-2.5 rounded-full bg-[#e5e3dc]" />
            <span className="size-2.5 rounded-full bg-[#e5e3dc]" />
            <span className="size-2.5 rounded-full bg-[#e5e3dc]" />
            <span className="ml-3 truncate text-xs text-muted">{preview ? preview.identity.name : "Aperçu"}</span>
          </div>
          <div className="h-[70vh] overflow-y-auto [transform:translateZ(0)]">
            {preview && page ? (
              <SiteRenderer site={preview} page={page} mode="edit" />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-3 p-10 text-center text-muted">
                <Sparkles aria-hidden="true" className="size-8 text-indigo" />
                <p>Votre site apparaîtra ici dès que la mise en page sera prête, puis se complétera au fil de la rédaction.</p>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
