import type { AIContent, AIProvider } from "./types";

function anthropicContent(content: AIContent) {
  if (typeof content === "string") return content;
  return content.map((block) =>
    block.type === "text" ? block : { type: "image", source: { type: "base64", media_type: block.image.mediaType, data: block.image.base64 } },
  );
}

function openaiContent(content: AIContent) {
  if (typeof content === "string") return content;
  return content.map((block) =>
    block.type === "text" ? block : { type: "image_url", image_url: { url: `data:${block.image.mediaType};base64,${block.image.base64}` } },
  );
}

// Fournisseurs appelés en HTTP, sans SDK : peu de dépendances, et la clé ne quitte
// jamais le serveur. Les modèles se règlent par variables d'environnement.

export function anthropicProvider(apiKey: string): AIProvider {
  return {
    id: "anthropic",
    async complete({ model, system, messages, maxTokens, signal }) {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({ model, system, messages: messages.map((m) => ({ role: m.role, content: anthropicContent(m.content) })), max_tokens: maxTokens }),
        signal,
      });
      if (!response.ok) throw new Error(`Anthropic HTTP ${response.status}`);
      const data = (await response.json()) as {
        content?: { type: string; text?: string }[];
        usage?: { input_tokens?: number; output_tokens?: number };
      };
      return {
        text: (data.content ?? []).filter((b) => b.type === "text").map((b) => b.text ?? "").join(""),
        inputTokens: data.usage?.input_tokens ?? 0,
        outputTokens: data.usage?.output_tokens ?? 0,
      };
    },
  };
}

export function openaiProvider(apiKey: string, baseUrl = "https://api.openai.com/v1"): AIProvider {
  return {
    id: "openai",
    async complete({ model, system, messages, maxTokens, signal, json }) {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model,
          messages: [{ role: "system", content: system }, ...messages.map((m) => ({ role: m.role, content: openaiContent(m.content) }))],
          max_completion_tokens: maxTokens,
          ...(json ? { response_format: { type: "json_object" } } : {}),
        }),
        signal,
      });
      if (!response.ok) throw new Error(`OpenAI HTTP ${response.status}`);
      const data = (await response.json()) as {
        choices?: { message?: { content?: string } }[];
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      return {
        text: data.choices?.[0]?.message?.content ?? "",
        inputTokens: data.usage?.prompt_tokens ?? 0,
        outputTokens: data.usage?.completion_tokens ?? 0,
      };
    },
  };
}
