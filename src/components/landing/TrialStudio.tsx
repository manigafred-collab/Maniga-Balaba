"use client";

import { ArrowRight, Monitor, Smartphone, Sparkles } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { BuildFrame, type BuildStep } from "./BuildFrame";
import { SECTOR_EXAMPLES, type PreviewSummary } from "./examples";
import { promptTarget } from "./links";
import { addPreviewFonts } from "./PreviewFonts";

// Le moteur (analyse du texte + modèles + rendu) tourne dans le navigateur : rien
// n'est envoyé au serveur tant que le visiteur ne crée pas de compte.
type Engine = typeof import("./preview-model");
let enginePromise: Promise<Engine> | null = null;
const loadEngine = () => (enginePromise ??= import("./preview-model"));

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const MIN = 10;
const STORAGE_KEY = "essai-description";

/** Essai sans compte : description → premier aperçu construit section par section. */
export function TrialStudio({ loggedIn, initialText }: { loggedIn: boolean; initialText: string }) {
  const area = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState(initialText);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<PreviewSummary | null>(null);
  const [node, setNode] = useState<ReactNode>(null);
  const [step, setStep] = useState<BuildStep>(0);
  const [built, setBuilt] = useState("");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const run = useRef(0);
  const target = useRef("");
  const reduced = useRef(false);

  const build = useCallback(async (prompt: string) => {
    const id = ++run.current;
    const alive = () => run.current === id;
    const engine = await loadEngine();
    if (!alive()) return;
    const { site, summary: next } = engine.previewModel(prompt);
    target.current = next.signature;
    addPreviewFonts(next.fontsHref);
    const swap = () => {
      setSummary(next);
      setNode(<engine.PreviewSite site={site} />);
      setBuilt(prompt);
    };
    if (reduced.current) {
      swap();
      setStep("done");
      return;
    }
    setStep(0);
    await wait(400);
    if (!alive()) return;
    swap();
    await wait(900);
    if (!alive()) return;
    for (let s = 1; s <= next.labels.length + 1; s++) {
      setStep(s);
      await wait(s === 1 ? 500 : 800);
      if (!alive()) return;
    }
    setStep("done");
  }, []);

  // Au chargement : exemple choisi, ou description gardée dans ce navigateur.
  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let start = initialText;
    if (!start) {
      try {
        start = window.sessionStorage.getItem(STORAGE_KEY) ?? "";
      } catch {
        start = "";
      }
      if (start) setText(start);
    }
    void loadEngine();
    if (start.trim().length >= MIN) void build(start.trim());
  }, [build, initialText]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, text);
    } catch {
      // Stockage indisponible (navigation privée stricte) : sans conséquence.
    }
  }, [text]);

  // Une fois un premier aperçu affiché, il suit le texte quand ce que le moteur comprend change.
  useEffect(() => {
    const value = text.trim();
    if (!built || value.length < MIN || value === built) return;
    const timer = setTimeout(async () => {
      const engine = await loadEngine();
      if (engine.previewModel(value).summary.signature !== target.current) void build(value);
    }, 800);
    return () => clearTimeout(timer);
  }, [text, built, build]);

  function preview(event: React.FormEvent) {
    event.preventDefault();
    const value = text.trim();
    if (value.length < MIN) {
      setError("Décrivez votre activité en une phrase au moins (10 caractères).");
      area.current?.focus();
      return;
    }
    void build(value);
  }

  const done = step === "done" && summary !== null;
  const continueHref = promptTarget(built || text, loggedIn);

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
      <form onSubmit={preview} noValidate className="flex flex-col gap-4">
        <label htmlFor="essai-description" className="text-sm font-semibold text-fg">
          Votre activité, en une ou deux phrases
        </label>
        <div className="glass group relative rounded-2xl p-2 shadow-[0_30px_80px_-30px_rgba(124,58,237,0.5)] focus-within:ring-2 focus-within:ring-aurora/50">
          <div className="relative flex flex-col rounded-xl bg-surface/80">
            <textarea
              ref={area}
              id="essai-description"
              rows={5}
              value={text}
              maxLength={1500}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "essai-erreur" : "essai-astuce"}
              onChange={(e) => {
                setText(e.target.value);
                if (error) setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) preview(e);
              }}
              placeholder="Crée un site pour mon restaurant « Chez Awa » à Abidjan : cuisine ivoirienne, réservation par WhatsApp. Couleurs : vert et orange."
              className="block min-h-40 w-full resize-none bg-transparent px-4 pb-2 pt-3.5 text-[17px] leading-relaxed text-fg placeholder:text-fg-muted/80 focus:outline-none focus-visible:outline-none"
            />
            <div className="flex flex-col gap-2 border-t border-fg/5 p-2 sm:flex-row sm:items-center sm:justify-between">
              <span id="essai-astuce" className="flex items-start gap-1.5 px-2 text-xs text-fg-muted">
                <Sparkles aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-aurora" />
                Astuce : mettez le nom entre guillemets, par exemple « Chez Awa », et vos couleurs.
              </span>
              <button
                type="submit"
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-aurora to-[#5b21b6] px-6 font-semibold text-white shadow-[0_10px_30px_-10px_rgba(124,58,237,0.9)] transition hover:brightness-110 active:scale-[0.98]"
              >
                Voir mon aperçu
                <ArrowRight aria-hidden="true" className="size-4" />
              </button>
            </div>
          </div>
        </div>
        {error && (
          <p id="essai-erreur" role="alert" className="text-sm text-alert">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Partir d'un exemple">
          <span className="text-[13px] text-fg-muted">Partir d&apos;un exemple :</span>
          {SECTOR_EXAMPLES.map((ex) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => {
                setText(ex.text);
                setError(null);
                void build(ex.text);
              }}
              className="rounded-full border border-fg/10 bg-white/60 px-3 py-1.5 text-[13px] text-fg-muted transition hover:border-aurora/40 hover:text-fg"
            >
              {ex.label}
            </button>
          ))}
        </div>
        <p className="text-sm text-fg-muted">Votre description reste dans votre navigateur tant que vous ne créez pas de compte.</p>
      </form>

      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-fg-muted" aria-live="polite">
            {done ? "Votre premier aperçu" : summary ? "Construction en cours…" : "Votre aperçu apparaîtra ici"}
          </p>
          <div className="flex shrink-0 rounded-lg border border-fg/10 bg-white p-0.5 text-[11px] font-semibold" role="group" aria-label="Format de l'aperçu">
            {(
              [
                ["desktop", "Ordinateur", Monitor],
                ["mobile", "Téléphone", Smartphone],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                aria-pressed={device === id}
                onClick={() => setDevice(id)}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 transition ${device === id ? "bg-fg text-surface" : "text-fg-muted hover:text-fg"}`}
              >
                <Icon aria-hidden="true" className="size-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className={device === "mobile" ? "mx-auto w-[46%] min-w-[170px]" : "w-full"}>
          <BuildFrame
            labels={summary?.labels ?? []}
            step={summary ? step : 0}
            host={summary?.host ?? "votre-site.exemple"}
            width={device === "mobile" ? 390 : 1280}
            ratio={device === "mobile" ? 1.75 : 0.66}
            initialScale={0.45}
          >
            {node}
          </BuildFrame>
        </div>
        {summary && (
          <div className="flex flex-wrap items-center gap-2">
            {summary.chips.map((chip, i) => (
              <span key={`${built}-${chip.label}`} className="chip-in glass inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs" style={{ animationDelay: `${i * 120}ms` }}>
                <span className="text-fg-muted">{chip.label}</span>
                <span className="font-medium text-fg">{chip.value}</span>
                {chip.swatches && (
                  <span className="flex -space-x-1" aria-hidden="true">
                    {chip.swatches.map((c, k) => (
                      <span key={k} className="size-3 rounded-full ring-2 ring-white" style={{ background: c }} />
                    ))}
                  </span>
                )}
              </span>
            ))}
          </div>
        )}
        {done && (
          <div className="glass flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold text-fg">Ce premier jet vous plaît ?</p>
              <p className="mt-1 text-sm leading-relaxed text-fg-muted">
                {summary.pending ? "Les passages [entre crochets] seront rédigés par l'IA. " : ""}
                {loggedIn
                  ? "Lancez la génération complète : l'IA rédige vos textes, vous modifiez, puis vous publiez."
                  : "Créez votre compte gratuit pour continuer : l'IA rédige vos textes, vous modifiez, puis vous publiez. Votre description est reprise automatiquement."}
              </p>
            </div>
            <Link
              href={continueHref}
              className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-fg px-5 py-2.5 text-center font-semibold text-surface transition hover:bg-fg/90"
            >
              {loggedIn ? "Générer mon site complet" : "Créer mon compte et continuer"}
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        )}
        <p className="text-xs leading-relaxed text-fg-muted">
          Ce premier aperçu est calculé à partir de votre texte par le moteur : modèle de votre métier, couleurs et pages. La génération complète rédige ensuite vos textes avec l&apos;IA ;
          vous relisez tout avant de publier.
        </p>
      </div>
    </div>
  );
}
