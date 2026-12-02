import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { demoSite } from "@/templates";
import { isSafeHref, isSafeImageSrc, safeParseSite } from "@/site/schema";

describe("schéma de site", () => {
  it("n'accepte que des liens sûrs", () => {
    for (const ok of ["/contact", "#tarifs", "https://exemple.com", "mailto:a@b.co", "tel:+2250700000000"]) assert.ok(isSafeHref(ok), ok);
    for (const bad of ["javascript:alert(1)", " JavaScript:alert(1)", "//evil.com", "data:text/html,x", "vbscript:x"]) assert.equal(isSafeHref(bad), false, bad);
  });

  it("n'accepte que des images https ou servies par la plateforme", () => {
    assert.ok(isSafeImageSrc("https://images.exemple.com/a.jpg"));
    assert.ok(isSafeImageSrc("/uploads/abc.png"));
    for (const bad of ["http://exemple.com/a.jpg", "//cdn/x.png", "data:image/svg+xml,<svg onload=alert(1)>", "javascript:x"]) assert.equal(isSafeImageSrc(bad), false, bad);
  });

  it("refuse un lien javascript: glissé dans un bouton", () => {
    const site = demoSite("restaurant");
    const hero = site.pages[0].sections.find((s) => s.type === "hero");
    assert.ok(hero && hero.type === "hero" && hero.primaryCta);
    hero.primaryCta.href = "javascript:alert(document.cookie)";
    assert.equal(safeParseSite(site).success, false);
  });

  it("exige une page d'accueil et des adresses de pages uniques", () => {
    const noHome = demoSite("conseil");
    noHome.pages = noHome.pages.filter((p) => p.slug !== "");
    assert.equal(safeParseSite(noHome).success, false);

    const dup = demoSite("conseil");
    dup.pages[1].slug = dup.pages[2].slug;
    assert.equal(safeParseSite(dup).success, false);
  });

  it("refuse les champs inconnus du moteur de rendu (types de section)", () => {
    const site = demoSite("tech") as unknown as { pages: { sections: { type: string }[] }[] };
    site.pages[0].sections[0].type = "script";
    assert.equal(safeParseSite(site).success, false);
  });
});
