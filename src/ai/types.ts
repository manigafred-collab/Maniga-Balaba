import type { ZodType, ZodTypeDef } from "zod";

/** Tâches IA. Chacune est routée vers un modèle adapté à sa complexité. */
export type AITask = "analyze" | "copy" | "edit" | "product";

/** Image jointe à une demande (photo de produit). */
export interface AIImage {
  mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif";
  base64: string;
}

export type AIContent = string | ({ type: "text"; text: string } | { type: "image"; image: AIImage })[];

export type ProviderId = "mock" | "anthropic" | "openai";

export interface AIRequest<T> {
  task: AITask;
  system: string;
  user: string;
  /** Schéma de la sortie attendue (l'entrée brute du modèle est inconnue). */
  schema: ZodType<T, ZodTypeDef, unknown>;
  maxTokens: number;
  timeoutMs: number;
  /** Images jointes au message (modèles capables de les lire). */
  images?: AIImage[];
  /** Résultat déterministe utilisé par le fournisseur simulé, et en secours si l'IA échoue. */
  fallback: () => T;
}

export interface AICallRecord {
  task: AITask;
  provider: ProviderId;
  model: string;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  /** null quand les tarifs du modèle ne sont pas configurés. */
  costUsd: number | null;
  ok: boolean;
  /** Vrai si le résultat vient du secours déterministe. */
  fallbackUsed: boolean;
  attempts: number;
  error?: string;
}

export interface AIResult<T> {
  data: T;
  record: AICallRecord;
}

export interface AIProvider {
  id: ProviderId;
  /** Appel brut : renvoie le texte du modèle et la consommation. */
  complete(input: {
    model: string;
    system: string;
    messages: { role: "user" | "assistant"; content: AIContent }[];
    maxTokens: number;
    signal: AbortSignal;
    json: boolean;
  }): Promise<{ text: string; inputTokens: number; outputTokens: number }>;
}
