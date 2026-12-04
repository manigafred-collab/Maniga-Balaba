import { z } from "zod";
import { ANALYZE_SYSTEM, asData } from "@/ai/prompts";
import { extractColors, type RequestedColors } from "./colors";
import type { AIClient } from "@/ai/client";
import type { AICallRecord } from "@/ai/types";
import { LANGUAGES, SECTOR_IDS, type Language, type SectorId } from "@/site/constants";
import { SECTORS } from "@/templates";

export interface PromptAnalysis {
  sector: SectorId;
  /** 0 à 1 : sûreté de la détection du secteur. */
  confidence: number;
  name: string;
  city: string;
  language: Language;
  style: "minimal" | "premium";
  contact: { email: string; phone: string; whatsapp: string; address: string };
  /** Couleurs explicitement demandées (sinon celles du modèle sectoriel). */
  colors: RequestedColors | null;
}

export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

const KNOWN_CITIES = [
  "Abidjan", "Bouaké", "Yamoussoukro", "San-Pédro", "Korhogo", "Daloa", "Dakar", "Thiès", "Saint-Louis",
  "Lomé", "Cotonou", "Porto-Novo", "Douala", "Yaoundé", "Bamako", "Ouagadougou", "Bobo-Dioulasso", "Niamey",
  "Conakry", "Libreville", "Brazzaville", "Kinshasa", "Lubumbashi", "Nouakchott", "N'Djamena", "Bangui",
  "Kigali", "Bujumbura", "Antananarivo", "Casablanca", "Rabat", "Marrakech", "Tunis", "Alger", "Paris",
  "Lyon", "Marseille", "Toulouse", "Bordeaux", "Lille", "Nantes", "Bruxelles", "Genève", "Montréal", "Québec",
];

const COUNTRIES = [
  "cote d", "senegal", "mali", "burkina", "benin", "togo", "cameroun", "gabon", "congo", "guinee", "niger", "maroc",
  "tunisie", "algerie", "france", "belgique", "suisse", "canada", "madagascar", "rwanda", "burundi", "tchad",
  "mauritanie", "centrafrique", "ghana", "nigeria", "afrique",
];

const SCORED_SECTORS = SECTORS.map((s) => ({ id: s.id, keywords: s.keywords.map(normalize) }));

/** Secteur le plus probable d'après les mots-clés. */
export function detectSector(prompt: string): { sector: SectorId; confidence: number } {
  const text = ` ${normalize(prompt).replace(/[^a-z0-9' -]/g, " ")} `;
  const scores = SCORED_SECTORS.map(({ id, keywords }) => {
    let score = 0;
    for (const k of keywords) {
      if (text.includes(` ${k} `) || text.includes(` ${k}s `) || text.includes(` ${k}x `)) score += 1 + k.split(" ").length * 0.5;
    }
    return { id, score };
  }).sort((a, b) => b.score - a.score);
  const [top, second] = scores;
  if (!top || top.score === 0) return { sector: "services", confidence: 0 };
  return { sector: top.id, confidence: top.score / (top.score + (second?.score ?? 0) + 1) };
}

function extractName(prompt: string): string {
  const quoted = prompt.match(/[«"“]\s*([^»"”\n]{2,60}?)\s*[»"”]/);
  if (quoted) return quoted[1].trim();
  const named = prompt.match(
    /(?:appel[ée]e?s?|nomm[ée]e?s?|s'appelle|du nom de|intitul[ée]e?|named|called)\s+([A-ZÀ-Ý0-9][\wÀ-ÿ'&.-]*(?:\s+[A-ZÀ-Ý0-9&][\wÀ-ÿ'&.-]*){0,4})/,
  );
  if (named) return named[1].replace(/[.,;:]+$/, "").trim();
  return "";
}

function extractCity(prompt: string): string {
  const text = normalize(prompt);
  for (const city of KNOWN_CITIES) {
    if (new RegExp(`\\b${normalize(city).replace(/[-']/g, "[-' ]")}\\b`).test(text)) return city;
  }
  // « à Bouaké », « in Lagos » ; pas « en … » ni « au … », qui précèdent surtout un pays.
  // Le tiret sert de séparateur entre deux parties (« Grand-Bassam »), jamais de fin de nom.
  const m = prompt.match(/(?:^|[\s,(])(?:à|sur|dans la ville de|in)\s+([A-ZÀ-Ý][a-zà-ÿ']{2,}(?:[ -][A-ZÀ-Ý][a-zà-ÿ']{2,})?)/);
  if (!m) return "";
  return COUNTRIES.some((c) => normalize(m[1]).startsWith(c)) ? "" : m[1];
}

function extractContact(prompt: string): PromptAnalysis["contact"] {
  const email = prompt.match(/[^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,}/i)?.[0] ?? "";
  const phone = prompt.match(/(?:\+|00)?\d[\d .-]{7,}\d/)?.[0]?.trim() ?? "";
  const whatsapp = phone && /whats\s?app/i.test(prompt) ? phone : "";
  return { email, phone, whatsapp, address: "" };
}

function detectLanguage(prompt: string): Language {
  const words = normalize(prompt).split(/\W+/);
  const en = words.filter((w) => ["the", "and", "website", "for", "with", "my", "our", "a", "we", "is"].includes(w)).length;
  const fr = words.filter((w) => ["le", "la", "les", "et", "site", "pour", "avec", "mon", "notre", "un", "une", "des", "je"].includes(w)).length;
  return en > fr ? "en" : "fr";
}

function detectStyle(prompt: string): "minimal" | "premium" {
  return /anim|premium|luxe|luxueux|haut de gamme|elegant|prestige|immersif|3d/.test(normalize(prompt)) ? "premium" : "minimal";
}

export interface AnalyzeOptions {
  sector?: SectorId;
  name?: string;
  language?: Language;
  style?: "minimal" | "premium";
}

/** Analyse locale, instantanée et gratuite. */
export function analyzeHeuristic(prompt: string, options: AnalyzeOptions = {}): PromptAnalysis {
  const detected = detectSector(prompt);
  const name = options.name?.trim() || extractName(prompt);
  return {
    sector: options.sector ?? detected.sector,
    confidence: options.sector ? 1 : detected.confidence,
    name: name || "Mon entreprise",
    city: extractCity(prompt),
    language: options.language ?? detectLanguage(prompt),
    style: options.style ?? detectStyle(prompt),
    contact: extractContact(prompt),
    colors: extractColors(prompt),
  };
}

const analyzeSchema = z.object({
  sector: z.enum(SECTOR_IDS),
  name: z.string().max(80),
  city: z.string().max(80),
  language: z.enum(LANGUAGES),
});

/**
 * Analyse complète : heuristique d'abord ; l'IA n'est consultée que si le secteur
 * est incertain ou le nom absent, pour ne pas allonger le chemin critique.
 */
export async function analyzePrompt(
  prompt: string,
  options: AnalyzeOptions,
  ai: AIClient,
): Promise<{ analysis: PromptAnalysis; call: AICallRecord | null }> {
  const local = analyzeHeuristic(prompt, options);
  const needsAI = !ai.isSimulated && ((!options.sector && local.confidence < 0.5) || local.name === "Mon entreprise");
  if (!needsAI) return { analysis: local, call: null };

  const { data, record } = await ai.generateJSON({
    task: "analyze",
    system: ANALYZE_SYSTEM,
    user: `Secteurs possibles : ${SECTOR_IDS.join(", ")}.\n${asData("demande_client", prompt)}`,
    schema: analyzeSchema,
    maxTokens: 200,
    timeoutMs: 8000,
    fallback: () => ({ sector: local.sector, name: "", city: local.city, language: local.language }),
  });
  return {
    analysis: {
      ...local,
      sector: options.sector ?? data.sector,
      confidence: options.sector ? 1 : Math.max(local.confidence, record.fallbackUsed ? 0 : 0.7),
      name: options.name?.trim() || data.name.trim() || local.name,
      city: data.city.trim() || local.city,
      language: options.language ?? data.language,
    },
    call: record,
  };
}
