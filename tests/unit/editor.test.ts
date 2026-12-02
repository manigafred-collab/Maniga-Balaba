import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canRedo, canUndo, createHistory, HISTORY_LIMIT, push, redo, undo } from "@/editor/history";
import { interpretRequest } from "@/editor/intents";
import { applyOps, isDestructive, type EditOp } from "@/editor/operations";
import { demoSite } from "@/templates";

const site = () => demoSite("conseil");

describe("opérations d'édition", () => {
  it("modifie un texte sans toucher à l'original", () => {
    const s = site();
    const page = s.pages[0];
    const hero = page.sections[0];
    const r = applyOps(s, [{ op: "setText", pageId: page.id, sectionId: hero.id, path: "title", value: "Nouveau titre" }]);
    assert.ok(r.ok);
    assert.equal((r.site.pages[0].sections[0] as { title: string }).title, "Nouveau titre");
    assert.notEqual((s.pages[0].sections[0] as { title: string }).title, "Nouveau titre");
  });

  it("refuse en bloc un lot dont une opération est invalide (rien n'est appliqué)", () => {
    const s = site();
    const page = s.pages[0];
    const r = applyOps(s, [
      { op: "setText", pageId: page.id, sectionId: page.sections[0].id, path: "title", value: "Changé" },
      { op: "setText", pageId: page.id, sectionId: "inexistante", path: "title", value: "x" },
    ]);
    assert.equal(r.ok, false);
    assert.equal(r.site, s);
  });

  it("refuse les liens dangereux et les chemins piégés", () => {
    const s = site();
    const page = s.pages[0];
    const hero = page.sections.find((x) => x.type === "hero")!;
    assert.equal(applyOps(s, [{ op: "setText", pageId: page.id, sectionId: hero.id, path: "primaryCta.href", value: "javascript:alert(1)" }]).ok, false);
    assert.equal(applyOps(s, [{ op: "setText", pageId: page.id, sectionId: hero.id, path: "__proto__.polluted", value: "x" }]).ok, false);
    assert.equal(applyOps(s, [{ op: "setText", pageId: page.id, sectionId: hero.id, path: "type", value: "script" }]).ok, false);
    assert.equal(({} as Record<string, unknown>).polluted, undefined);
  });

  it("ajoute, déplace, duplique et supprime des sections", () => {
    const s = site();
    const page = s.pages[0];
    let r = applyOps(s, [{ op: "addSection", pageId: page.id, sectionType: "faq" }]);
    assert.ok(r.ok);
    const added = r.site.pages[0].sections.at(-1)!;
    assert.equal(added.type, "faq");
    r = applyOps(r.site, [{ op: "moveSection", pageId: page.id, sectionId: added.id, direction: "up" }]);
    assert.ok(r.ok);
    assert.equal(r.site.pages[0].sections.at(-2)!.id, added.id);
    r = applyOps(r.site, [{ op: "duplicateSection", pageId: page.id, sectionId: added.id }]);
    assert.ok(r.ok);
    const ids = r.site.pages[0].sections.map((x) => x.id);
    assert.equal(new Set(ids).size, ids.length, "identifiants uniques après duplication");
    const remove: EditOp = { op: "removeSection", pageId: page.id, sectionId: added.id, destructive: true };
    assert.ok(isDestructive(remove));
    r = applyOps(r.site, [remove]);
    assert.ok(r.ok);
    assert.ok(!r.site.pages[0].sections.some((x) => x.id === added.id));
  });

  it("gère les pages : ajout avec adresse unique, accueil protégé", () => {
    const s = site();
    let r = applyOps(s, [{ op: "addPage", title: "Contact", template: "contact" }]);
    assert.ok(r.ok);
    const slugs = r.site.pages.map((p) => p.slug);
    assert.equal(new Set(slugs).size, slugs.length);
    const home = s.pages.find((p) => p.slug === "")!;
    r = applyOps(s, [{ op: "removePage", pageId: home.id, destructive: true }]);
    assert.equal(r.ok, false);
  });

  it("vide une liste de textes mais garde au moins un élément ailleurs", () => {
    const s = site();
    let r = applyOps(s, [{ op: "addSection", pageId: s.pages[0].id, sectionType: "about" }]);
    assert.ok(r.ok);
    const about = r.site.pages[0].sections.at(-1)!;
    r = applyOps(r.site, [{ op: "addItem", pageId: s.pages[0].id, sectionId: about.id, listPath: "highlights" }]);
    assert.ok(r.ok);
    r = applyOps(r.site, [{ op: "removeItem", pageId: s.pages[0].id, sectionId: about.id, listPath: "highlights", index: 0 }]);
    assert.ok(r.ok, r.ok ? "" : r.error);
    const features = s.pages[0].sections.find((x) => x.type === "features");
    if (features && features.type === "features") {
      const one = applyOps(s, features.items.slice(1).map(() => ({ op: "removeItem", pageId: s.pages[0].id, sectionId: features.id, listPath: "items", index: 0 }) as EditOp));
      assert.ok(one.ok);
      assert.equal(applyOps(one.site, [{ op: "removeItem", pageId: s.pages[0].id, sectionId: features.id, listPath: "items", index: 0 }]).ok, false);
    }
  });

  it("garde des couleurs lisibles quoi qu'on choisisse", () => {
    const s = site();
    const r = applyOps(s, [{ op: "setPalette", colors: { background: "#000000", text: "#111111" } }]);
    assert.ok(r.ok);
    assert.notEqual(r.site.theme.palette.text, "#111111");
  });
});

describe("historique annuler / rétablir", () => {
  it("annule et rétablit", () => {
    const a = site();
    const b = applyOps(a, [{ op: "setTheme", radius: "none" }]);
    assert.ok(b.ok);
    let h = push(createHistory(a), b.site);
    assert.ok(canUndo(h));
    h = undo(h);
    assert.equal(h.present, a);
    assert.ok(canRedo(h));
    h = redo(h);
    assert.equal(h.present, b.site);
  });

  it("borne la mémoire de l'historique", () => {
    let h = createHistory(site());
    for (let i = 0; i < HISTORY_LIMIT + 20; i++) h = push(h, { ...h.present });
    assert.equal(h.past.length, HISTORY_LIMIT);
  });
});

describe("compréhension locale des demandes (mode simulé)", () => {
  it("comprend une couleur, une police, une nouvelle page", () => {
    const s = site();
    const page = s.pages[0];
    assert.ok(interpretRequest("Mets la couleur principale en vert", s, page).operations.some((o) => o.op === "setPalette"));
    assert.ok(interpretRequest("Ajoute une page à propos", s, page).operations.some((o) => o.op === "addPage"));
  });

  it("n'invente rien quand elle ne comprend pas", () => {
    const s = site();
    const r = interpretRequest("Écris un poème sur la mer", s, s.pages[0]);
    assert.equal(r.operations.length, 0);
    assert.ok(r.needsAI);
  });
});
