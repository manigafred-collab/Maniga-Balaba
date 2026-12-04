import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createAIClient } from "@/ai/client";
import type { AIProvider } from "@/ai/types";
import { detectSector } from "@/engine/express/analyze";
import { runExpress, type ExpressEvent } from "@/engine/express/pipeline";
import { safeParseSite } from "@/site/schema";

const mock = () => createAIClient({ provider: "mock", models: { analyze: "simulation", copy: "simulation", edit: "simulation", product: "simulation" }, pricing: {} });

/** Fournisseur qui répond n'importe quoi : le moteur doit retomber sur ses pieds. */
const broken: AIProvider = {
  id: "openai",
  async complete() {
    return { text: "désolé, je ne peux pas répondre en JSON", inputTokens: 10, outputTokens: 10 };
  },
};

/** Fournisseur qui tente d'inventer et d'injecter du code. */
const hostile: AIProvider = {
  id: "anthropic",
  async complete({ messages }) {
    const first = messages[0].content;
    const user = typeof first === "string" ? first : "";
    if (user.includes("<textes>")) {
      const match = user.match(/<textes>\s*([\s\S]*?)\s*<\/textes>/);
      const texts = JSON.parse(match ? match[1] : "{}") as Record<string, string>;
      const out = Object.fromEntries(Object.keys(texts).map((k, i) => [k, i % 2 ? "<script>alert(1)</script>" : "N°1 de la ville, 98 % de clients satisfaits"]));
      return { text: JSON.stringify({ texts: out }), inputTokens: 100, outputTokens: 100 };
    }
    return { text: JSON.stringify({ sector: "restaurant", name: "Chez Awa", city: "Dakar", language: "fr", tone: "chaleureux" }), inputTokens: 50, outputTokens: 20 };
  },
};

describe("moteur Express", () => {
  it("détecte le secteur à partir de la demande", () => {
    assert.equal(detectSector("Je tiens un petit restaurant de poisson braisé à Dakar").sector, "restaurant");
    assert.equal(detectSector("Cabinet d'avocats en droit des affaires").sector, "avocat");
    assert.equal(detectSector("Agence immobilière, location et vente d'appartements").sector, "immobilier");
  });

  it("émet les étapes, un aperçu rapide puis le site complet", async () => {
    const events: ExpressEvent[] = [];
    const result = await runExpress({ prompt: "Salon de coiffure afro à Abidjan, tresses et soins" }, mock(), (e) => events.push(e));
    const types = events.map((e) => e.type);
    assert.equal(types[0], "stage");
    assert.ok(types.includes("preview"));
    assert.equal(types.at(-1), "done");
    const firstPreview = types.indexOf("preview");
    assert.ok(firstPreview < types.lastIndexOf("stage"), "l'aperçu arrive avant la fin des étapes");
    assert.ok(safeParseSite(result.site).success);
    assert.equal(result.metrics.simulated, true);
    assert.ok(result.metrics.firstPreviewMs <= result.metrics.completeMs);
  });

  it("reste valide si l'IA répond n'importe quoi (secours déterministe)", async () => {
    const ai = createAIClient({ provider: "openai", models: { analyze: "m", copy: "m", edit: "m", product: "m" }, pricing: {} }, broken);
    const result = await runExpress({ prompt: "Boulangerie pâtisserie artisanale à Lomé" }, ai);
    assert.ok(safeParseSite(result.site).success);
    assert.ok(result.metrics.calls.some((c) => c.fallbackUsed));
  });

  it("n'accepte ni code ni affirmations inventées venant de l'IA", async () => {
    const ai = createAIClient({ provider: "anthropic", models: { analyze: "m", copy: "m", edit: "m", product: "m" }, pricing: {} }, hostile);
    const result = await runExpress({ prompt: "Restaurant sénégalais à Dakar" }, ai);
    const json = JSON.stringify(result.site);
    assert.ok(!json.includes("98 %"), "chiffre inventé repris");
    assert.ok(!json.includes("N°1"), "distinction inventée reprise");
    assert.ok(safeParseSite(result.site).success);
    // Le texte « <script> » peut subsister comme texte : il sera échappé à l'affichage (voir renderer.test).
  });

  it("calcule le coût seulement si les tarifs sont fournis", async () => {
    const ai = createAIClient({ provider: "anthropic", models: { analyze: "m", copy: "m", edit: "m", product: "m" }, pricing: { m: { input: 1, output: 2 } } }, hostile);
    const result = await runExpress({ prompt: "Restaurant à Dakar" }, ai);
    assert.equal(typeof result.metrics.costUsd, "number");
  });
});

describe("lecture de la demande : couleurs et ville", () => {
  const isa = `Isa Shop est une boutique en ligne de sacs à main, de chaussures et de bijoux pour femmes, basée à [ville], en Côte d'Ivoire.
Commandes par WhatsApp. Style souhaité : élégant et féminin, couleurs prune, doré et rose poudré.`;

  it("applique les couleurs demandées (prune, doré, rose poudré)", async () => {
    const { extractColors } = await import("@/engine/express/colors");
    assert.deepEqual(extractColors(isa), { primary: "#5B2A4E", accent: "#C39A4C", background: "#F2DCD6" });
    // Une couleur qui décrit un produit n'est pas une demande de charte graphique.
    assert.equal(extractColors("Vente de sacs noirs et de chaussures rouges à Dakar."), null);
    const { composeSite } = await import("@/templates");
    const site = composeSite({ name: "Isa Shop", city: "", sector: "ecommerce", language: "fr", contact: { email: "", phone: "", whatsapp: "", address: "" }, seed: 1, animation: "premium", colors: extractColors(isa) });
    assert.equal(site.theme.palette.primary, "#5B2A4E");
    assert.equal(site.theme.palette.background, "#F2DCD6");
    assert.ok(safeParseSite(site).success);
  });

  it("ne prend pas un pays pour une ville", async () => {
    const { analyzeHeuristic } = await import("@/engine/express/analyze");
    assert.equal(analyzeHeuristic(isa).city, "");
    assert.equal(analyzeHeuristic("Boutique de sacs basée à Bouaké, en Côte d'Ivoire").city, "Bouaké");
    assert.equal(analyzeHeuristic("Salon de coiffure au Sénégal, à Ziguinchor").city, "Ziguinchor");
    assert.equal(analyzeHeuristic("Hôtel à Grand-Bassam : chambres vue mer").city, "Grand-Bassam");
  });
});
