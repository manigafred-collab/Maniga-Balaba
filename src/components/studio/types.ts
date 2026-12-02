import type { EditOp } from "@/editor/operations";
import type { Page, SiteConfig } from "@/site/schema";

export interface StudioLimits {
  planName: string;
  pagesPerSite: number;
  customDomains: number;
  removeBadge: boolean;
  versionsKept: number;
}

export interface PublicationInfo {
  subdomain: string;
  status: "live" | "unpublished" | "failed";
  versionId: string;
  publishedAt: string;
  updatedAt: string;
}

export type Selection = { sectionId: string; path?: string } | null;

/** Ce que les panneaux de l'atelier reçoivent pour lire et modifier le site. */
export interface EditorApi {
  site: SiteConfig;
  page: Page;
  projectId: string;
  readOnly: boolean;
  limits: StudioLimits;
  selection: Selection;
  /** Applique des opérations ; renvoie le message d'erreur ou null. */
  apply: (ops: EditOp[], coalesceKey?: string) => string | null;
  /** Comme apply, mais affiche l'erreur dans une notification. */
  run: (ops: EditOp[]) => boolean;
  /** État le plus récent (à jour immédiatement après apply, avant le rendu suivant). */
  latestSite: () => SiteConfig;
  select: (selection: Selection, scrollIntoView?: boolean) => void;
  selectPage: (pageId: string) => void;
  notify: (message: string, tone?: "info" | "danger" | "success") => void;
}
