import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { introducedClaim } from "@/engine/claims";
import { applyTexts, extractTexts } from "@/engine/express/copy";
import { demoSite } from "@/templates";

describe("garde-fou contre les affirmations inventées", () => {
  it("refuse un chiffre absent du texte d'origine et de la demande", () => {
    assert.match(introducedClaim("Une cuisine maison.", "Plus de 500 clients chaque mois.", "restaurant à Dakar") ?? "", /chiffre/);
    assert.equal(introducedClaim("Ouvert 7 jours sur 7.", "Nous vous accueillons 7 jours sur 7.", ""), null);
    assert.equal(introducedClaim("Notre équipe.", "Une équipe de 12 personnes.", "nous sommes 12 personnes"), null);
  });

  it("refuse distinctions, garanties et labels non fournis", () => {
    assert.ok(introducedClaim("Nos services.", "Le meilleur cabinet de la ville.", ""));
    assert.ok(introducedClaim("Nos services.", "Satisfait ou remboursé.", ""));
    assert.ok(introducedClaim("Nos services.", "Entreprise certifiée et primée.", ""));
    assert.equal(introducedClaim("Nos services.", "Des services soignés, pensés pour vous.", ""), null);
    assert.equal(introducedClaim("Nos services.", "Garage agréé par les assurances.", "garage agréé par les assurances"), null);
  });

  it("garde le texte d'origine quand la réécriture invente", () => {
    const page = demoSite("restaurant").pages[0];
    const fields = extractTexts(page);
    const titlePath = Object.keys(fields).find((k) => k.endsWith(".title") && k.startsWith("sections."))!;
    const original = fields[titlePath].text;
    const invented = applyTexts(page, { [titlePath]: "Élu meilleur restaurant 2024" }, fields, "un restaurant à Dakar");
    const kept = titlePath.split(".").reduce<unknown>((n, k) => (n as Record<string, unknown>)[k], invented);
    assert.equal(kept, original);

    const honest = applyTexts(page, { [titlePath]: "Une table généreuse au cœur de Dakar" }, fields, "un restaurant à Dakar");
    const changed = titlePath.split(".").reduce<unknown>((n, k) => (n as Record<string, unknown>)[k], honest);
    assert.equal(changed, "Une table généreuse au cœur de Dakar");
  });

  it("ne transmet jamais prix, liens, avis ni chiffres clés à l'IA", () => {
    const site = demoSite("restaurant");
    for (const page of site.pages) {
      for (const path of Object.keys(extractTexts(page))) {
        assert.ok(!/\.(price|href|src|quote|author|value)$/.test(path), path);
      }
    }
  });
});
