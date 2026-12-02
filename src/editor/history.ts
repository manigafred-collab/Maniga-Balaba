import type { SiteConfig } from "@/site/schema";

// Historique annuler / rétablir de l'éditeur (en mémoire, côté navigateur).
// Les versions enregistrées côté serveur complètent cet historique.

export interface History {
  past: SiteConfig[];
  present: SiteConfig;
  future: SiteConfig[];
}

export const HISTORY_LIMIT = 100;

export function createHistory(site: SiteConfig): History {
  return { past: [], present: site, future: [] };
}

export function push(history: History, next: SiteConfig): History {
  if (next === history.present) return history;
  return {
    past: [...history.past, history.present].slice(-HISTORY_LIMIT),
    present: next,
    future: [],
  };
}

export function undo(history: History): History {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1];
  return { past: history.past.slice(0, -1), present: previous, future: [history.present, ...history.future] };
}

export function redo(history: History): History {
  if (history.future.length === 0) return history;
  const [next, ...rest] = history.future;
  return { past: [...history.past, history.present], present: next, future: rest };
}

export const canUndo = (h: History) => h.past.length > 0;
export const canRedo = (h: History) => h.future.length > 0;
