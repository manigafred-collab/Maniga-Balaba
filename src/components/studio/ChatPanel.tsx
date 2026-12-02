"use client";

import { Bot, Check, Loader2, Send, Undo2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { SiteConfig } from "@/site/schema";
import { api, errorMessage } from "./api";

export interface Proposal {
  summary: string;
  site: SiteConfig;
  destructive: boolean;
  count: number;
}

interface Message {
  id: number;
  role: "user" | "assistant";
  text: string;
  tone?: "error" | "applied" | "cancelled";
}

const SUGGESTIONS = [
  "Mets la couleur principale en vert forêt",
  "Ajoute une page Questions fréquentes",
  "Utilise une police plus élégante pour les titres",
  "Rends le site plus aéré et plus premium",
  "Ajoute une section galerie sur l'accueil",
];

export function ChatPanel({
  projectId,
  pageId,
  pageTitle,
  getSite,
  proposal,
  onProposal,
  onAccept,
  onCancel,
  readOnly,
  simulatedAI,
  credits,
}: {
  projectId: string;
  pageId: string;
  pageTitle: string;
  getSite: () => SiteConfig;
  proposal: Proposal | null;
  onProposal: (proposal: Proposal) => void;
  onAccept: () => void;
  onCancel: () => void;
  readOnly: boolean;
  simulatedAI: boolean;
  credits: number | null;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  const add = (m: Omit<Message, "id">) => setMessages((list) => [...list, { ...m, id: nextId.current++ }]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, proposal]);

  useEffect(() => setConfirmed(false), [proposal]);

  async function send(text: string) {
    const message = text.trim();
    if (message.length < 2 || busy || proposal) return;
    setInput("");
    add({ role: "user", text: message });
    setBusy(true);
    try {
      const res = await api<{ summary: string; operations: unknown[]; needsAI: boolean; preview: SiteConfig | null; destructive: boolean; simulated: boolean }>(`/api/projects/${projectId}/chat`, {
        body: { message, pageId, site: getSite() },
      });
      if (res.preview && res.operations.length > 0) {
        add({ role: "assistant", text: res.summary });
        onProposal({ summary: res.summary, site: res.preview, destructive: res.destructive, count: res.operations.length });
      } else {
        add({
          role: "assistant",
          text:
            res.summary ||
            (res.needsAI
              ? "Cette demande nécessite l'IA réelle (non branchée sur cette installation). Vous pouvez faire la modification à la main dans le panneau de droite."
              : "Je n'ai pas trouvé de modification à proposer. Reformulez en précisant la page ou la section."),
        });
      }
    } catch (error) {
      add({ role: "assistant", text: errorMessage(error), tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <div className="flex shrink-0 items-center gap-2 border-b border-line px-4 py-3">
        <Bot aria-hidden="true" className="size-5 text-indigo" />
        <div className="min-w-0">
          <h2 className="text-sm font-bold">Assistant</h2>
          <p className="truncate text-xs text-muted">Page affichée : {pageTitle}</p>
        </div>
      </div>

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-4" aria-live="polite">
        {messages.length === 0 && (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted">Décrivez une modification. Elle s&apos;affiche d&apos;abord en aperçu : rien n&apos;est enregistré sans votre accord.</p>
            <div className="flex flex-col gap-1.5">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" disabled={readOnly || busy || !!proposal} onClick={() => send(s)} className="rounded-xl border border-line px-3 py-2 text-left text-[13px] hover:border-indigo hover:bg-indigo-soft disabled:opacity-50">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        <ol className="flex flex-col gap-3">
          {messages.map((m) => (
            <li
              key={m.id}
              className={cn(
                "max-w-[92%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed",
                m.role === "user" ? "self-end bg-indigo text-white" : "self-start bg-paper",
                m.tone === "error" && "border border-danger/30 bg-danger-soft text-danger",
                m.tone === "applied" && "border border-success/30 bg-success-soft text-success",
                m.tone === "cancelled" && "text-muted",
              )}
            >
              {m.text}
            </li>
          ))}
          {busy && (
            <li className="flex items-center gap-2 self-start rounded-2xl bg-paper px-3.5 py-2.5 text-[13.5px] text-muted">
              <Loader2 aria-hidden="true" className="size-4 animate-spin" /> Préparation d&apos;une proposition…
            </li>
          )}
        </ol>

        {proposal && (
          <div className="mt-4 flex flex-col gap-3 rounded-2xl border-2 border-saffron bg-saffron-soft p-3.5">
            <p className="text-[13px] font-bold text-[#6f3c06]">Proposition en aperçu ({proposal.count} modification{proposal.count > 1 ? "s" : ""})</p>
            {proposal.destructive && (
              <label className="flex items-start gap-2 text-[13px] text-[#6f3c06]">
                <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 size-4 accent-danger" />
                <span>Cette proposition supprime du contenu. Je confirme (elle restera annulable avec Ctrl+Z).</span>
              </label>
            )}
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                disabled={readOnly || (proposal.destructive && !confirmed)}
                onClick={() => {
                  onAccept();
                  add({ role: "assistant", text: "Modification appliquée. Ctrl+Z pour revenir en arrière.", tone: "applied" });
                }}
              >
                <Check aria-hidden="true" />
                Appliquer
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  onCancel();
                  add({ role: "assistant", text: "Proposition annulée : rien n'a été modifié.", tone: "cancelled" });
                }}
              >
                <X aria-hidden="true" />
                Annuler
              </Button>
            </div>
          </div>
        )}
      </div>

      <form
        className="shrink-0 border-t border-line p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        <div className="flex items-end gap-2 rounded-2xl border border-line bg-white p-2 focus-within:border-indigo">
          <label htmlFor="assistant-input" className="sr-only">
            Votre demande
          </label>
          <textarea
            id="assistant-input"
            value={input}
            rows={2}
            maxLength={2000}
            disabled={readOnly || busy || !!proposal}
            placeholder={proposal ? "Appliquez ou annulez la proposition d'abord" : "Ex. : change le titre de l'accueil par…"}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(input);
              }
            }}
            className="min-h-11 flex-1 resize-none bg-transparent px-1.5 text-sm outline-none"
          />
          <Button type="submit" size="icon" aria-label="Envoyer" disabled={readOnly || busy || !!proposal || input.trim().length < 2}>
            <Send aria-hidden="true" />
          </Button>
        </div>
        <p className="mt-2 flex items-start gap-1.5 text-[11.5px] leading-snug text-muted">
          <Undo2 aria-hidden="true" className="mt-px size-3 shrink-0" />
          {simulatedAI
            ? "IA simulée : seules les demandes simples sont comprises (couleurs, polices, pages, sections, espacements)."
            : `1 crédit par proposition, rendu si rien n'est proposé.${credits !== null ? ` Solde : ${credits} crédit${credits > 1 ? "s" : ""}.` : ""}`}
        </p>
      </form>
    </div>
  );
}
