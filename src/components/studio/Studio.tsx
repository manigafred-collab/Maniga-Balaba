"use client";

import { AlertTriangle, ArrowLeft, Check, CloudOff, Eye, Globe2, Loader2, Monitor, Redo2, Smartphone, Tablet, Undo2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { createHistory, push, redo as redoHistory, undo as undoHistory, canRedo, canUndo, type History } from "@/editor/history";
import { applyOps, type EditOp } from "@/editor/operations";
import { cn } from "@/lib/cn";
import type { Catalog } from "@/commerce/catalog";
import { SiteRenderer } from "@/renderer/SiteRenderer";
import type { SiteConfig } from "@/site/schema";
import { api, ApiError, errorMessage } from "./api";
import { ChatPanel, type Proposal } from "./ChatPanel";
import { Inspector, type InspectorTab } from "./Inspector";
import { PublishPanel } from "./PublishPanel";
import type { EditorApi, PublicationInfo, Selection, StudioLimits } from "./types";

type Device = "desktop" | "tablet" | "mobile";
const DEVICES: { id: Device; label: string; width: number; icon: typeof Monitor }[] = [
  { id: "desktop", label: "Ordinateur", width: 1280, icon: Monitor },
  { id: "tablet", label: "Tablette", width: 834, icon: Tablet },
  { id: "mobile", label: "Téléphone", width: 390, icon: Smartphone },
];

type SaveState = { state: "saved" | "pending" | "saving" } | { state: "error" | "conflict"; message: string };

export interface StudioProps {
  project: { id: string; name: string; config: SiteConfig; updatedAt: string };
  readOnly: boolean;
  publication: PublicationInfo | null;
  limits: StudioLimits;
  credits: number | null;
  simulatedAI: boolean;
  emailVerified: boolean;
  rootDomain: string;
  localSites: boolean;
  appHost: string;
  /** Produits de la boutique, pour afficher les sections « Produits » dans l'aperçu. */
  catalog?: Catalog;
}

export function Studio({ project, readOnly, publication: initialPublication, limits, credits: initialCredits, simulatedAI, emailVerified, rootDomain, localSites, appHost, catalog }: StudioProps) {
  const projectId = project.id;
  // --------------------------------------------------------------- état du site
  const historyRef = useRef<History>(createHistory(project.config));
  const [history, setHistory] = useState<History>(historyRef.current);
  const commit = useCallback((next: History) => {
    historyRef.current = next;
    setHistory(next);
  }, []);
  const lastEdit = useRef<{ key: string | null; at: number }>({ key: null, at: 0 });

  const [name, setName] = useState(project.name);
  const [pageId, setPageId] = useState(project.config.pages[0].id);
  const [selection, setSelection] = useState<Selection>(null);
  const [device, setDevice] = useState<Device>("desktop");
  const [tab, setTab] = useState<InspectorTab>("section");
  const [pane, setPane] = useState<"chat" | "preview" | "inspect">("preview");
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [publication, setPublication] = useState(initialPublication);
  const [credits, setCredits] = useState(initialCredits);
  const [toast, setToast] = useState<{ id: number; message: string; tone: "info" | "danger" | "success" } | null>(null);

  const site = proposal?.site ?? history.present;
  const page = site.pages.find((p) => p.id === pageId) ?? site.pages[0];

  const notify = useCallback((message: string, tone: "info" | "danger" | "success" = "info") => setToast({ id: Date.now(), message, tone }), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.tone === "danger" ? 7000 : 4000);
    return () => clearTimeout(t);
  }, [toast]);

  /** Applique des opérations validées. Les frappes successives dans un même champ forment une seule étape d'annulation. */
  const apply = useCallback(
    (ops: EditOp[], coalesceKey?: string): string | null => {
      if (readOnly) return "Lecture seule : vos droits ne permettent pas de modifier ce site.";
      const result = applyOps(historyRef.current.present, ops);
      if (!result.ok) return result.error;
      const now = Date.now();
      const h = historyRef.current;
      if (coalesceKey && lastEdit.current.key === coalesceKey && now - lastEdit.current.at < 1500 && h.past.length > 0) {
        commit({ ...h, present: result.site, future: [] });
      } else {
        commit(push(h, result.site));
      }
      lastEdit.current = { key: coalesceKey ?? null, at: now };
      return null;
    },
    [commit, readOnly],
  );

  const run = useCallback(
    (ops: EditOp[]) => {
      const error = apply(ops);
      if (error) notify(error, "danger");
      return !error;
    },
    [apply, notify],
  );

  const undo = useCallback(() => {
    if (proposal || !canUndo(historyRef.current)) return;
    lastEdit.current = { key: null, at: 0 };
    commit(undoHistory(historyRef.current));
  }, [commit, proposal]);

  const redo = useCallback(() => {
    if (proposal || !canRedo(historyRef.current)) return;
    lastEdit.current = { key: null, at: 0 };
    commit(redoHistory(historyRef.current));
  }, [commit, proposal]);

  // ------------------------------------------------------ enregistrement auto
  const [save, setSave] = useState<SaveState>({ state: "saved" });
  const lastSaved = useRef<SiteConfig>(project.config);
  const updatedAt = useRef(project.updatedAt);
  const queue = useRef<Promise<boolean>>(Promise.resolve(true));
  const conflictRef = useRef(false);
  const blocked = save.state === "conflict";

  const saveNow = useCallback((): Promise<boolean> => {
    if (readOnly) return Promise.resolve(true);
    // Enregistre jusqu'à ce que le serveur ait exactement l'état affiché : l'utilisateur
    // a pu continuer à modifier (ou annuler) pendant l'envoi précédent.
    const run = async (): Promise<boolean> => {
      while (historyRef.current.present !== lastSaved.current) {
        if (conflictRef.current) return false;
        const config = historyRef.current.present;
        setSave({ state: "saving" });
        try {
          const res = await api<{ updatedAt: string }>(`/api/projects/${projectId}`, { method: "PATCH", body: { config, expectedUpdatedAt: updatedAt.current } });
          updatedAt.current = res.updatedAt;
          lastSaved.current = config;
        } catch (error) {
          const conflict = error instanceof ApiError && error.status === 409;
          if (conflict) conflictRef.current = true;
          setSave({ state: conflict ? "conflict" : "error", message: errorMessage(error) });
          return false;
        }
      }
      setSave({ state: "saved" });
      return true;
    };
    // Un seul envoi à la fois : deux envois simultanés se gêneraient (conflit de version).
    const next = queue.current.then(run, run);
    queue.current = next.catch(() => false);
    return next;
  }, [projectId, readOnly]);

  useEffect(() => {
    if (readOnly || blocked) return;
    if (history.present === lastSaved.current) {
      // Retour à l'état déjà enregistré (annuler puis rétablir, par exemple).
      setSave((s) => (s.state === "pending" ? { state: "saved" } : s));
      return;
    }
    setSave((s) => (s.state === "saving" ? s : { state: "pending" }));
    const t = setTimeout(() => void saveNow(), 1000);
    return () => clearTimeout(t);
  }, [history.present, readOnly, blocked, saveNow]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (historyRef.current.present !== lastSaved.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  // ------------------------------------------------------- raccourcis clavier
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = !!target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void saveNow();
        return;
      }
      if (typing) return;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      } else if (e.key === "Escape") {
        setSelection(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [redo, undo, saveNow]);

  // --------------------------------------------------------------- sélection
  const canvasRef = useRef<HTMLDivElement>(null);
  const scrollTarget = useRef<string | null>(null);

  const select = useCallback((next: Selection, scrollIntoView = false) => {
    setSelection(next);
    if (next) setTab("section");
    scrollTarget.current = next && scrollIntoView ? next.sectionId : null;
  }, []);

  useEffect(() => {
    if (!scrollTarget.current || !canvasRef.current) return;
    canvasRef.current.querySelector(`[data-section="${scrollTarget.current}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" });
    scrollTarget.current = null;
  }, [selection, site]);

  const selectPage = useCallback((id: string) => {
    setPageId(id);
    setSelection(null);
    canvasRef.current?.scrollTo({ top: 0 });
  }, []);

  function onCanvasClick(e: React.MouseEvent) {
    const target = e.target as HTMLElement;
    if (target.closest("a, button, summary")) e.preventDefault();
    const sectionEl = target.closest<HTMLElement>("[data-section]");
    const pageLink = target.closest<HTMLElement>("[data-page-slug]");
    if (pageLink && !sectionEl) {
      const next = site.pages.find((p) => p.slug === pageLink.dataset.pageSlug);
      if (next) selectPage(next.id);
      return;
    }
    if (!sectionEl?.dataset.section) return;
    const path = target.closest<HTMLElement>("[data-edit]")?.dataset.edit?.split(":")[1];
    select({ sectionId: sectionEl.dataset.section, path });
    if (!window.matchMedia("(min-width: 1024px)").matches) setPane("inspect");
  }

  // ------------------------------------------------- proposition de l'assistant
  async function acceptProposal() {
    if (!proposal) return;
    lastEdit.current = { key: null, at: 0 };
    commit(push(historyRef.current, proposal.site));
    const summary = proposal.summary;
    setProposal(null);
    if (await saveNow()) {
      try {
        await api(`/api/projects/${projectId}/versions`, { body: { label: `Assistant : ${summary}`.slice(0, 80), source: "ai_edit" } });
      } catch (error) {
        notify(`Modification appliquée, mais la version n'a pas pu être enregistrée : ${errorMessage(error)}`, "danger");
      }
    }
  }

  // ----------------------------------------------------------------- aperçu
  const frameRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setBox({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const deviceWidth = DEVICES.find((d) => d.id === device)!.width;
  // La mesure exclut la marge intérieure : c'est la place réellement disponible.
  const scale = Math.min(1, Math.max(box.width, 1) / deviceWidth);
  const frameHeight = Math.max(box.height, 1);

  const highlight = useMemo(() => {
    const rules = [".studio-canvas [data-section]{cursor:pointer}", ".studio-canvas [data-section]:hover{outline:2px dashed rgba(47,42,133,.5);outline-offset:-2px}"];
    if (selection) {
      const id = selection.sectionId.replace(/[^a-zA-Z0-9_-]/g, "");
      rules.push(`.studio-canvas [data-section="${id}"]{outline:3px solid #2f2a85!important;outline-offset:-3px}`);
      if (selection.path) rules.push(`.studio-canvas [data-edit="${id}:${selection.path.replace(/[^a-zA-Z0-9_.-]/g, "")}"]{outline:2px solid #f2a03d;outline-offset:3px;border-radius:2px}`);
    }
    return rules.join("\n");
  }, [selection]);

  const siteUrl = useCallback((sub: string) => (localSites ? `/s/${sub}` : `https://${sub}.${rootDomain}`), [localSites, rootDomain]);

  const editor: EditorApi = {
    site,
    page,
    projectId,
    readOnly,
    limits,
    selection,
    apply,
    run,
    latestSite: () => historyRef.current.present,
    select,
    selectPage,
    notify,
  };

  function openPreview() {
    const win = window.open("about:blank", "_blank");
    void saveNow().then(() => {
      const url = `/app/atelier/${projectId}/apercu/${page.slug}`.replace(/\/$/, "");
      if (win) win.location.href = url;
      else window.location.href = url;
    });
  }

  async function rename() {
    const next = window.prompt("Nom du site (visible seulement dans votre espace)", name);
    if (!next || !next.trim() || next.trim() === name) return;
    try {
      await api(`/api/projects/${projectId}/rename`, { body: { name: next.trim() } });
      setName(next.trim());
    } catch (error) {
      notify(errorMessage(error), "danger");
    }
  }

  function downloadDraft() {
    const blob = new Blob([JSON.stringify(historyRef.current.present, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "site"}-brouillon.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const live = publication?.status === "live";

  return (
    <div className="flex h-dvh flex-col bg-paper">
      <style>{highlight}</style>
      {/* --------------------------------------------------------- barre du haut */}
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-white px-3">
        <Link href="/app/sites" aria-label="Retour à mes sites" className="flex size-9 items-center justify-center rounded-lg hover:bg-ink/5">
          <ArrowLeft aria-hidden="true" className="size-4" />
        </Link>
        <button type="button" onClick={rename} disabled={readOnly} className="min-w-0 max-w-48 truncate rounded-lg px-2 py-1 text-left text-sm font-bold hover:bg-ink/5 sm:max-w-64" title="Renommer">
          {name}
        </button>
        <SaveIndicator save={save} readOnly={readOnly} onRetry={() => void saveNow()} />

        <div className="mx-auto hidden items-center gap-1 rounded-xl bg-paper p-1 md:flex" role="group" aria-label="Largeur de l'aperçu">
          {DEVICES.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={device === id}
              title={label}
              onClick={() => setDevice(id)}
              className={cn("flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold", device === id ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink")}
            >
              <Icon aria-hidden="true" className="size-4" />
              <span className="hidden xl:inline">{label}</span>
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <Button variant="ghost" size="icon" aria-label="Annuler (Ctrl+Z)" title="Annuler (Ctrl+Z)" disabled={readOnly || !!proposal || !canUndo(history)} onClick={undo}>
            <Undo2 aria-hidden="true" />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Rétablir (Ctrl+Maj+Z)" title="Rétablir (Ctrl+Maj+Z)" disabled={readOnly || !!proposal || !canRedo(history)} onClick={redo}>
            <Redo2 aria-hidden="true" />
          </Button>
          <Button variant="secondary" size="sm" onClick={openPreview} className="hidden sm:inline-flex">
            <Eye aria-hidden="true" />
            Aperçu
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setTab("publish");
              setPane("inspect");
            }}
          >
            <Globe2 aria-hidden="true" />
            {live ? "En ligne" : "Publier"}
          </Button>
        </div>
      </header>

      {save.state === "conflict" && (
        <div role="alert" className="flex flex-wrap items-center gap-3 border-b border-danger/30 bg-danger-soft px-4 py-2.5 text-sm text-danger">
          <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
          <span className="min-w-0 flex-1">{save.message}</span>
          <Button size="sm" variant="secondary" onClick={downloadDraft}>
            Télécharger mes modifications
          </Button>
          <Button size="sm" variant="danger" onClick={() => window.location.reload()}>
            Recharger
          </Button>
        </div>
      )}
      {readOnly && <div className="border-b border-line bg-indigo-soft px-4 py-2 text-sm text-indigo-dark">Lecture seule : vous pouvez consulter ce site mais pas le modifier.</div>}

      {/* --------------------------------------------------------- trois panneaux */}
      <div className="grid min-h-0 flex-1 lg:grid-cols-[300px_minmax(0,1fr)_340px] xl:grid-cols-[320px_minmax(0,1fr)_360px]">
        <aside aria-label="Assistant" className={cn("min-h-0 border-r border-line", pane === "chat" ? "block" : "hidden lg:block")}>
          <ChatPanel
            projectId={projectId}
            pageId={page.id}
            pageTitle={page.title}
            getSite={() => historyRef.current.present}
            proposal={proposal}
            onProposal={(p) => {
              setProposal(p);
              setPane("preview");
              if (!simulatedAI) setCredits((c) => (c === null ? c : Math.max(0, c - 1)));
            }}
            onAccept={() => void acceptProposal()}
            onCancel={() => setProposal(null)}
            readOnly={readOnly}
            simulatedAI={simulatedAI}
            credits={credits}
          />
        </aside>

        <section aria-label="Aperçu du site" className={cn("relative min-h-0 flex-col", pane === "preview" ? "flex" : "hidden lg:flex")}>
          <div className="flex shrink-0 items-center gap-2 overflow-x-auto border-b border-line bg-white px-3 py-2">
            <span className="text-xs font-semibold text-muted">Page :</span>
            {site.pages.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => selectPage(p.id)}
                aria-current={p.id === page.id ? "page" : undefined}
                className={cn("shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold", p.id === page.id ? "bg-indigo text-white" : "text-muted hover:bg-ink/5 hover:text-ink")}
              >
                {p.title}
              </button>
            ))}
          </div>
          {proposal && (
            <div className="flex shrink-0 flex-wrap items-center gap-2 border-b-2 border-saffron bg-saffron-soft px-4 py-2 text-sm text-[#6f3c06]">
              <span className="min-w-0 flex-1 font-semibold">Aperçu de la proposition : rien n&apos;est encore enregistré.</span>
              <Button size="sm" variant="secondary" onClick={() => setProposal(null)}>
                Annuler
              </Button>
              <Button size="sm" disabled={proposal.destructive} title={proposal.destructive ? "Confirmez la suppression dans le panneau de l'assistant" : undefined} onClick={() => void acceptProposal()}>
                <Check aria-hidden="true" />
                Appliquer
              </Button>
            </div>
          )}
          <div ref={frameRef} className="flex min-h-0 flex-1 justify-center overflow-hidden" style={{ padding: device === "desktop" ? 0 : 16 }}>
            {box.width > 0 && (
              <div style={{ width: deviceWidth * scale, height: frameHeight }} className={cn("shrink-0 overflow-hidden bg-white", device !== "desktop" && "rounded-2xl border border-line shadow-lg")}>
                {/* La transformation sert aussi de repère aux éléments « fixed » du site (bouton WhatsApp). */}
                <div style={{ width: deviceWidth, height: frameHeight / scale, transform: `scale(${scale})`, transformOrigin: "top left" }}>
                  <div ref={canvasRef} className="studio-canvas h-full overflow-y-auto overscroll-contain" onClick={onCanvasClick} onSubmitCapture={(e) => e.preventDefault()}>
                    <SiteRenderer site={site} page={page} mode="edit" catalog={catalog} />
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        <aside aria-label="Réglages" className={cn("min-h-0 border-l border-line", pane === "inspect" ? "block" : "hidden lg:block")}>
          <Inspector
            editor={editor}
            tab={tab}
            onTab={setTab}
            locked={!!proposal}
            publishPanel={
              <PublishPanel
                projectId={projectId}
                projectName={name}
                readOnly={readOnly}
                limits={limits}
                emailVerified={emailVerified}
                rootDomain={rootDomain}
                localSites={localSites}
                appHost={appHost}
                siteUrl={siteUrl}
                publication={publication}
                onPublication={setPublication}
                saveNow={saveNow}
                onRestored={(config, at) => {
                  lastEdit.current = { key: null, at: 0 };
                  lastSaved.current = config;
                  updatedAt.current = at;
                  commit(push(historyRef.current, config));
                  setSave({ state: "saved" });
                  setSelection(null);
                  if (!config.pages.some((p) => p.id === pageId)) setPageId(config.pages[0].id);
                }}
                notify={notify}
              />
            }
          />
        </aside>
      </div>

      {/* --------------------------------------------- navigation sur petit écran */}
      <nav aria-label="Panneaux de l'atelier" className="grid shrink-0 grid-cols-3 border-t border-line bg-white lg:hidden">
        {(
          [
            ["chat", "Assistant"],
            ["preview", "Aperçu"],
            ["inspect", "Réglages"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={pane === id} onClick={() => setPane(id)} className={cn("h-12 text-sm font-semibold", pane === id ? "text-indigo" : "text-muted")}>
            {label}
          </button>
        ))}
      </nav>

      {toast && (
        <div
          key={toast.id}
          role={toast.tone === "danger" ? "alert" : "status"}
          className={cn(
            "fixed bottom-16 left-1/2 z-50 max-w-[min(92vw,520px)] -translate-x-1/2 rounded-xl px-4 py-3 text-sm font-medium shadow-xl lg:bottom-6",
            toast.tone === "danger" ? "bg-danger text-white" : toast.tone === "success" ? "bg-success text-white" : "bg-ink text-white",
          )}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

function SaveIndicator({ save, readOnly, onRetry }: { save: SaveState; readOnly: boolean; onRetry: () => void }) {
  if (readOnly) return null;
  const base = "hidden items-center gap-1.5 text-xs sm:flex";
  switch (save.state) {
    case "saved":
      return (
        <span className={cn(base, "text-success")} role="status">
          <Check aria-hidden="true" className="size-3.5" /> Enregistré
        </span>
      );
    case "pending":
    case "saving":
      return (
        <span className={cn(base, "text-muted")} role="status">
          <Loader2 aria-hidden="true" className="size-3.5 animate-spin" /> Enregistrement…
        </span>
      );
    case "error":
      return (
        <button type="button" onClick={onRetry} title={save.message} className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-danger hover:bg-danger-soft">
          <CloudOff aria-hidden="true" className="size-3.5" /> Non enregistré — réessayer
        </button>
      );
    case "conflict":
      return (
        <span className="flex items-center gap-1.5 text-xs font-semibold text-danger">
          <AlertTriangle aria-hidden="true" className="size-3.5" /> Conflit
        </span>
      );
  }
}
