import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contrastRatio } from "@/site/color";
import { SECTOR_IDS } from "@/site/constants";
import { safeParseSite } from "@/site/schema";
import { composeSite, demoSite, SECTORS } from "@/templates";

describe("modèles sectoriels", () => {
  it("couvre les 20 secteurs", () => {
    assert.equal(SECTORS.length, 20);
    assert.deepEqual(new Set(SECTORS.map((s) => s.id)), new Set(SECTOR_IDS));
  });

  for (const sector of SECTOR_IDS) {
    it(`${sector} : sites valides, lisibles, sans avis ni chiffres inventés`, () => {
      for (let seed = 0; seed < 5; seed++) {
        const site = composeSite({ name: "Maison Test", city: "Abidjan", sector, language: "fr", contact: { email: "", phone: "", whatsapp: "", address: "" }, seed, animation: "subtle" });
        const parsed = safeParseSite(site);
        assert.ok(parsed.success, parsed.success ? "" : JSON.stringify(parsed.error.issues[0]));
        const p = site.theme.palette;
        assert.ok(contrastRatio(p.text, p.background) >= 4.5, `texte/fond ${p.text} ${p.background}`);
        assert.ok(contrastRatio(p.muted, p.background) >= 4.5, `secondaire/fond ${p.muted} ${p.background}`);
        assert.ok(contrastRatio(p.onPrimary, p.primary) >= 4.5, `bouton ${p.onPrimary} ${p.primary}`);
        for (const page of site.pages) {
          for (const section of page.sections) {
            // Avis et chiffres clés ne sont jamais générés : seulement fournis par le client.
            assert.ok(section.type !== "testimonials" && section.type !== "stats", `${sector} contient ${section.type}`);
          }
        }
      }
    });
  }

  it("varie selon la graine (deux prompts, deux sites différents)", () => {
    const a = demoSite("restaurant", 0);
    const b = demoSite("restaurant", 1);
    assert.notDeepEqual(a.theme, b.theme);
  });
});
