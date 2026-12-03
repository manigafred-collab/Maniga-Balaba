import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { applyOps } from "@/editor/operations";
import { SiteRenderer } from "@/renderer/SiteRenderer";
import { SECTOR_IDS } from "@/site/constants";
import { demoSite } from "@/templates";

describe("moteur de rendu", () => {
  it("rend toutes les pages de tous les modèles avec un seul titre principal", () => {
    for (const sector of SECTOR_IDS) {
      const site = demoSite(sector);
      for (const page of site.pages) {
        const html = renderToStaticMarkup(<SiteRenderer site={site} page={page} />);
        assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1, `${sector}/${page.slug}`);
        assert.ok(!/<script/i.test(html), `${sector}/${page.slug} contient un script`);
        assert.ok(!html.includes("data-edit"), "attributs d'édition absents du site publié");
      }
    }
  });

  it("échappe le texte : une balise script saisie reste du texte", () => {
    const site = demoSite("tech");
    const page = site.pages[0];
    const r = applyOps(site, [{ op: "setText", pageId: page.id, sectionId: page.sections[0].id, path: "title", value: '<script>alert("x")</script><img src=x onerror=alert(1)>' }]);
    assert.ok(r.ok);
    const html = renderToStaticMarkup(<SiteRenderer site={r.site} page={r.site.pages[0]} />);
    assert.ok(!html.includes("<script>alert"));
    assert.ok(!html.includes("<img src=x"));
    assert.ok(html.includes("&lt;script&gt;"));
  });

  it("ajoute les repères de sélection en mode édition et neutralise les liens", () => {
    const site = demoSite("restaurant");
    const html = renderToStaticMarkup(<SiteRenderer site={site} page={site.pages[0]} mode="edit" />);
    assert.ok(html.includes("data-section="));
    assert.ok(html.includes("data-edit="));
    assert.ok(!/href="\/(?!\/)[a-z]/.test(html), "aucun lien interne actif en édition");
  });

  it("préfixe les liens internes d'un site servi sous un chemin", () => {
    const site = demoSite("restaurant");
    const html = renderToStaticMarkup(<SiteRenderer site={site} page={site.pages[0]} basePath="/s/chez-awa" />);
    assert.ok(html.includes('href="/s/chez-awa/contact"') || html.includes('href="/s/chez-awa/'), "liens préfixés");
  });

  it("n'active le formulaire que sur un site publié", () => {
    const site = demoSite("conseil");
    const contact = site.pages.find((p) => p.sections.some((s) => s.type === "contact"))!;
    const preview = renderToStaticMarkup(<SiteRenderer site={site} page={contact} />);
    assert.ok(/<button[^>]*type="submit"[^>]*disabled/.test(preview));
    const live = renderToStaticMarkup(<SiteRenderer site={site} page={contact} formAction="/api/sites/x/contact" />);
    assert.ok(live.includes('action="/api/sites/x/contact"'));
  });
});

describe("affichage", () => {
  it("met une espace insécable avant les points d'interrogation en français", async () => {
    const { frenchSpacing } = await import("@/renderer/typography");
    assert.equal(frenchSpacing("Une question ? Écrivez-nous !"), "Une question ? Écrivez-nous !");
    const site = demoSite("ecommerce");
    const page = site.pages[0];
    const r = applyOps(site, [{ op: "setText", pageId: page.id, sectionId: page.sections[0].id, path: "title", value: "Une question ? Une commande ?" }]);
    assert.ok(r.ok);
    const html = renderToStaticMarkup(<SiteRenderer site={r.site} page={r.site.pages[0]} />);
    assert.ok(html.includes("Une question ? Une commande ?"));
  });

  it("peut masquer le nom quand le logo le contient déjà (sans le retirer pour les lecteurs d'écran)", () => {
    const site = demoSite("ecommerce");
    const r = applyOps(site, [{ op: "setIdentity", logo: { src: "https://exemple.com/logo.png", alt: "Isa Shop" }, showName: false }]);
    assert.ok(r.ok);
    const html = renderToStaticMarkup(<SiteRenderer site={r.site} page={r.site.pages[0]} />);
    assert.match(html, /<span class="sr-only">[^<]+<\/span>/);
  });
});

describe("boutique sur le site", () => {
  it("affiche les produits du catalogue et la page produit avec son formulaire", async () => {
    const { composeSite } = await import("@/templates/compose");
    const { shopConfig } = await import("@/commerce/catalog");
    const { defaultStoreSettings } = await import("@/commerce/settings");
    const { ProductView } = await import("@/renderer/product");
    const site = composeSite({ name: "Isa Shop", city: "Abidjan", sector: "ecommerce", language: "fr", contact: { email: "", phone: "", whatsapp: "2250700000000", address: "" }, seed: 3, animation: "none" });
    const product = { id: "11111111-1111-4111-8111-111111111111", name: "Sac cabas", slug: "sac-cabas", description: "Beau sac.\n\n• Anse\n• Poche", price: 15000, compareAtPrice: 20000, images: ["https://exemple.test/sac.jpg"], options: [{ name: "Couleur", values: ["Noir", "Camel"] }], offers: [{ quantity: 2, price: 27000, label: "" }], available: true, category: "Sacs" };
    const catalog = { products: [product, { ...product, id: "22222222-2222-4222-8222-222222222222", name: "Bague", slug: "bague", category: "Bijoux", available: false }], shop: shopConfig("p", defaultStoreSettings()) };
    const shopPage = site.pages.find((p) => p.sections.some((s) => s.type === "products"))!;
    const html = renderToStaticMarkup(<SiteRenderer site={site} page={shopPage} catalog={catalog} basePath="/s/isa" />);
    assert.ok(html.includes('href="/s/isa/produit/sac-cabas"'));
    assert.ok(html.includes("−25 %"));
    assert.ok(html.includes("Épuisé"));
    const home = site.pages[0];
    const page = { ...home, id: "__produit", slug: "produit/sac-cabas", sections: [] };
    const productHtml = renderToStaticMarkup(<SiteRenderer site={site} page={page} catalog={catalog} main={(ctx) => <ProductView ctx={ctx} product={product} related={[]} />} />);
    assert.equal((productHtml.match(/<h1[\s>]/g) ?? []).length, 1);
    assert.ok(productHtml.includes("Commander maintenant"));
    assert.ok(productHtml.includes("Commander sur WhatsApp"));
    assert.ok(productHtml.includes("Noir") && productHtml.includes("2 articles"));
  });
});
