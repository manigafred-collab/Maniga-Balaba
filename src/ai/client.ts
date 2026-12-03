import { anthropicProvider, openaiProvider } from "./providers";
import type { AICallRecord, AIContent, AIProvider, AIRequest, AIResult, AITask, ProviderId } from "./types";

// Client IA unique : routage par tâche, validation du JSON par schéma,
// une tentative de réparation, secours déterministe, mesure du coût et de la latence.

export interface AIClientConfig {
  provider: ProviderId;
  models: Record<AITask, string>;
  /** Prix en dollars par million de jetons, par modèle. Vide = coût non calculé. */
  pricing: Record<string, { input: number; output: number }>;
  /** Latence simulée du fournisseur « mock », pour les tests de performance. */
  mockLatencyMs?: number;
}

export interface AIClient {
  config: AIClientConfig;
  isSimulated: boolean;
  generateJSON<T>(request: AIRequest<T>): Promise<AIResult<T>>;
}

/** Extrait le premier objet JSON d'une réponse (le modèle peut l'entourer de texte). */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const source = fenced ? fenced[1] : text;
  const start = source.indexOf("{");
  const end = source.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("Aucun objet JSON dans la réponse");
  return JSON.parse(source.slice(start, end + 1));
}

export function costOf(
  pricing: AIClientConfig["pricing"],
  model: string,
  inputTokens: number,
  outputTokens: number,
): number | null {
  const p = pricing[model];
  if (!p) return null;
  return (inputTokens * p.input + outputTokens * p.output) / 1_000_000;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createAIClient(config: AIClientConfig, provider?: AIProvider): AIClient {
  const isSimulated = config.provider === "mock" || !provider;

  return {
    config,
    isSimulated,
    async generateJSON<T>(request: AIRequest<T>): Promise<AIResult<T>> {
      const model = isSimulated ? "simulation" : config.models[request.task];
      const started = performance.now();
      const record: AICallRecord = {
        task: request.task,
        provider: isSimulated ? "mock" : config.provider,
        model,
        latencyMs: 0,
        inputTokens: 0,
        outputTokens: 0,
        costUsd: isSimulated ? 0 : null,
        ok: true,
        fallbackUsed: false,
        attempts: 0,
      };

      if (isSimulated || !provider) {
        if (config.mockLatencyMs) await sleep(config.mockLatencyMs);
        record.attempts = 1;
        record.fallbackUsed = true;
        record.latencyMs = Math.round(performance.now() - started);
        return { data: request.fallback(), record };
      }

      const first: AIContent = request.images?.length
        ? [...request.images.map((image) => ({ type: "image" as const, image })), { type: "text" as const, text: request.user }]
        : request.user;
      const messages: { role: "user" | "assistant"; content: AIContent }[] = [{ role: "user", content: first }];
      const signal = AbortSignal.timeout(request.timeoutMs);
      let lastError = "";

      // Deux tentatives au plus : la seconde renvoie l'erreur de validation au modèle.
      for (let attempt = 1; attempt <= 2; attempt++) {
        record.attempts = attempt;
        try {
          const out = await provider.complete({
            model,
            system: request.system,
            messages,
            maxTokens: request.maxTokens,
            signal,
            json: true,
          });
          record.inputTokens += out.inputTokens;
          record.outputTokens += out.outputTokens;
          const parsed = request.schema.safeParse(extractJson(out.text));
          if (parsed.success) {
            record.latencyMs = Math.round(performance.now() - started);
            record.costUsd = costOf(config.pricing, model, record.inputTokens, record.outputTokens);
            return { data: parsed.data, record };
          }
          lastError = parsed.error.issues
            .slice(0, 5)
            .map((i) => `${i.path.join(".")}: ${i.message}`)
            .join("; ");
          messages.push(
            { role: "assistant", content: out.text.slice(0, 8000) },
            { role: "user", content: `Ton JSON ne respecte pas le schéma (${lastError}). Renvoie uniquement le JSON corrigé.` },
          );
        } catch (error) {
          lastError = error instanceof Error ? error.message : String(error);
          if (signal.aborted) break;
        }
      }

      record.ok = false;
      record.fallbackUsed = true;
      record.error = lastError.slice(0, 300);
      record.latencyMs = Math.round(performance.now() - started);
      record.costUsd = costOf(config.pricing, model, record.inputTokens, record.outputTokens);
      return { data: request.fallback(), record };
    },
  };
}

/** Client configuré depuis l'environnement. Sans clé : mode simulé, signalé dans l'interface. */
export function aiClientFromEnv(env: NodeJS.ProcessEnv = process.env): AIClient {
  const requested = (env.AI_PROVIDER ?? "").toLowerCase();
  let pricing: AIClientConfig["pricing"] = {};
  try {
    pricing = env.AI_PRICING ? JSON.parse(env.AI_PRICING) : {};
  } catch {
    pricing = {};
  }
  const mockLatencyMs = Number(env.MOCK_AI_LATENCY_MS ?? 0) || 0;

  if (requested === "anthropic" && env.ANTHROPIC_API_KEY) {
    const fast = env.AI_MODEL_FAST || "claude-haiku-5-5";
    const standard = env.AI_MODEL_STANDARD || "claude-sonnet-5-5";
    return createAIClient(
      { provider: "anthropic", models: { analyze: fast, copy: standard, edit: standard, product: standard }, pricing },
      anthropicProvider(env.ANTHROPIC_API_KEY),
    );
  }
  if (requested === "openai" && env.OPENAI_API_KEY && env.AI_MODEL_FAST && env.AI_MODEL_STANDARD) {
    return createAIClient(
      {
        provider: "openai",
        models: { analyze: env.AI_MODEL_FAST, copy: env.AI_MODEL_STANDARD, edit: env.AI_MODEL_STANDARD, product: env.AI_MODEL_STANDARD },
        pricing,
      },
      openaiProvider(env.OPENAI_API_KEY, env.OPENAI_BASE_URL || undefined),
    );
  }
  return createAIClient({
    provider: "mock",
    models: { analyze: "simulation", copy: "simulation", edit: "simulation", product: "simulation" },
    pricing,
    mockLatencyMs,
  });
}
