import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatMoney, fromMinor, toMinor } from "@/commerce/money";
import { discountFor, priceLine, shippingFor, totals } from "@/commerce/pricing";
import { defaultStoreSettings, productInputSchema, slugify, storeSettingsSchema } from "@/commerce/settings";
import { normalizePhone, purchaseEvent } from "@/server/integrations/meta";
import { csvCell, readCustomer } from "@/server/services/orders";
import { openSecret, sealSecret } from "@/server/auth/secrets";
import type { DiscountCode, Order } from "@/server/db/types";

describe("monnaies", () => {
  it("convertit sans virgule flottante", () => {
    assert.equal(toMinor("12 500", "XOF"), 12500);
    assert.equal(toMinor("12,50", "EUR"), 1250);
    assert.equal(toMinor("12.5", "XOF"), null);
    assert.equal(toMinor("abc", "EUR"), null);
    assert.equal(fromMinor(1250, "EUR"), "12.50");
    assert.equal(fromMinor(12500, "XOF"), "12500");
    assert.match(formatMoney(12500, "XOF"), /12\s?500/);
  });
  it("crée des adresses de produit propres", () => {
    assert.equal(slugify("Sac à main « Élégance » 2026 !"), "sac-a-main-elegance-2026");
    assert.equal(slugify("***"), "produit");
  });
});

describe("prix d'une commande", () => {
  const product = { price: 15000, offers: [{ quantity: 2, price: 27000, label: "" }] };
  it("applique une offre par quantité exacte", () => {
    assert.deepEqual(priceLine(product, 2), { total: 27000, offerLabel: "Lot de 2" });
    assert.deepEqual(priceLine(product, 3), { total: 45000, offerLabel: "" });
  });
  it("vérifie les codes promo", () => {
    const code: DiscountCode = { id: "d", projectId: "p", code: "X", type: "percent", value: 15, minTotal: 10000, maxUses: 2, usedCount: 0, startsAt: null, endsAt: null, active: true, createdAt: new Date() };
    assert.deepEqual(discountFor(code, 20000, new Date()), { amount: 3000, problem: null });
    assert.ok(discountFor(code, 5000, new Date()).problem);
    assert.ok(discountFor({ ...code, endsAt: new Date(Date.now() - 1000) }, 20000, new Date()).problem);
    assert.ok(discountFor({ ...code, usedCount: 2 }, 20000, new Date()).problem);
    assert.deepEqual(discountFor({ ...code, type: "fixed", value: 50000 }, 20000, new Date()), { amount: 20000, problem: null });
    assert.ok(discountFor(null, 1, new Date()).problem);
  });
  it("calcule la livraison", () => {
    const s = defaultStoreSettings();
    assert.equal(shippingFor(s, "", 1000), 0);
    s.shipping = { mode: "zones", flatFee: 0, zones: [{ name: "Cocody", fee: 1000 }], freeAbove: 50000, note: "" };
    assert.equal(shippingFor(s, "cocody", 1000), 1000);
    assert.equal(shippingFor(s, "Yopougon", 60000), 0);
    assert.throws(() => shippingFor(s, "Yopougon", 1000));
    assert.deepEqual(totals([{ productId: "a", name: "", slug: "", quantity: 1, unitPrice: 5000, total: 5000, options: {}, offerLabel: "" }], 9000, 1000), { subtotal: 5000, discount: 5000, shipping: 1000, total: 1000 });
  });
});

describe("réglages et formulaire de commande", () => {
  it("complète les réglages anciens avec les valeurs par défaut", () => {
    const s = storeSettingsSchema.parse({ currency: "EUR" });
    assert.equal(s.currency, "EUR");
    assert.equal(s.orderForm.fields[0].id, "name");
  });
  it("n'accepte que l'adresse d'un script Google", () => {
    assert.equal(storeSettingsSchema.safeParse({ integrations: { sheetsWebhookUrl: "https://evil.example/exec" } }).success, false);
    assert.equal(storeSettingsSchema.safeParse({ integrations: { sheetsWebhookUrl: "https://script.google.com/macros/s/AKfy_123-x/exec" } }).success, true);
  });
  it("exige nom et téléphone et range les champs personnalisés", () => {
    const s = defaultStoreSettings();
    s.orderForm.fields.push({ id: "taille", label: "Pointure", type: "select", required: true, enabled: true, placeholder: "", options: ["38", "39"] });
    assert.throws(() => readCustomer(s, { name: "Awa", city: "Cocody", taille: "38" }));
    assert.throws(() => readCustomer(s, { name: "Awa", phone: "abc", city: "Cocody", taille: "38" }));
    assert.throws(() => readCustomer(s, { name: "Awa", phone: "0708091011", city: "Cocody", taille: "45" }));
    const c = readCustomer(s, { name: " Awa  Koné ", phone: "0708091011", city: "Cocody", taille: "38", inconnu: "x" });
    assert.equal(c.name, "Awa Koné");
    assert.deepEqual(c.extra, { Pointure: "38" });
  });
  it("refuse un prix barré inférieur et des offres en double", () => {
    assert.equal(productInputSchema.safeParse({ name: "A", price: 100, compareAtPrice: 50 }).success, false);
    assert.equal(productInputSchema.safeParse({ name: "A", price: 100, offers: [{ quantity: 2, price: 150 }, { quantity: 2, price: 140 }] }).success, false);
  });
});

describe("exports et intégrations", () => {
  it("neutralise les formules dans le CSV", () => {
    assert.equal(csvCell("=1+1"), "'=1+1");
    assert.equal(csvCell("-2"), "'-2");
    assert.equal(csvCell('a;b"c'), '"a;b""c"');
    assert.equal(csvCell(12), "12");
  });
  it("normalise et hache les données envoyées à Meta", () => {
    assert.equal(normalizePhone("07 08 09 10 11", "CI"), "2250708091011");
    assert.equal(normalizePhone("06 12 34 56 78", "FR"), "33612345678");
    assert.equal(normalizePhone("+221 77 123 45 67", "CI"), "221771234567");
    const order = { eventId: "e1", number: 4, total: 27000, currency: "XOF", items: [{ productId: "p", quantity: 2 }], customer: { name: "Awa Koné", phone: "0708091011", email: "", city: "Cocody", address: "", note: "", extra: {} } } as unknown as Order;
    const event = purchaseEvent(order, "CI", null);
    assert.equal(event.event_id, "e1");
    assert.equal(event.custom_data.value, 27000);
    assert.ok(!JSON.stringify(event).includes("0708091011"));
    assert.ok(!JSON.stringify(event).includes("Awa"));
  });
  it("chiffre les secrets quand une clé est définie", () => {
    const previous = process.env.DATA_ENCRYPTION_KEY;
    process.env.DATA_ENCRYPTION_KEY = "k".repeat(40);
    try {
      const sealed = sealSecret("jeton-secret");
      assert.ok(sealed.startsWith("v1:") && !sealed.includes("jeton-secret"));
      assert.equal(openSecret(sealed), "jeton-secret");
      process.env.DATA_ENCRYPTION_KEY = "z".repeat(40);
      assert.equal(openSecret(sealed), null);
    } finally {
      if (previous === undefined) delete process.env.DATA_ENCRYPTION_KEY;
      else process.env.DATA_ENCRYPTION_KEY = previous;
    }
  });
});

describe("connexion Google et lecture de pages fournisseur", () => {
  it("vérifie émetteur, audience, nonce et adresse confirmée du jeton Google", async () => {
    const { finishGoogle } = await import("@/server/auth/google");
    process.env.GOOGLE_CLIENT_ID = "client-test";
    process.env.GOOGLE_CLIENT_SECRET = "secret-test";
    const token = (claims: Record<string, unknown>) => `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.y`;
    const fake = (claims: Record<string, unknown>) => (async () => new Response(JSON.stringify({ id_token: token(claims) }))) as unknown as typeof fetch;
    const good = { iss: "https://accounts.google.com", aud: "client-test", exp: Math.floor(Date.now() / 1000) + 300, nonce: "n1", email: "Awa@Exemple.test", email_verified: true, name: "Awa" };
    assert.deepEqual(await finishGoogle("code", "v", "n1", fake(good)), { email: "awa@exemple.test", name: "Awa" });
    await assert.rejects(finishGoogle("code", "v", "autre", fake(good)));
    await assert.rejects(finishGoogle("code", "v", "n1", fake({ ...good, aud: "pirate" })));
    await assert.rejects(finishGoogle("code", "v", "n1", fake({ ...good, email_verified: false })));
    await assert.rejects(finishGoogle("code", "v", "n1", fake({ ...good, exp: 1 })));
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
  });

  it("refuse les adresses internes et lit une fiche produit", async () => {
    const { isPrivateAddress } = await import("@/server/integrations/safe-fetch");
    for (const ip of ["127.0.0.1", "10.1.2.3", "169.254.169.254", "192.168.1.1", "172.20.0.1", "::1", "fd00::1", "::ffff:127.0.0.1", "100.64.0.1"]) assert.ok(isPrivateAddress(ip), ip);
    for (const ip of ["8.8.8.8", "41.202.10.3", "2a00:1450:4007::1"]) assert.ok(!isPrivateAddress(ip), ip);
    const { extractProductPage, guardClaims } = await import("@/server/services/product-ai");
    const html = `<html><head><meta property="og:title" content="Sac &amp; cuir"><meta property="og:image" content="/img/sac.jpg"></head><body><script type="application/ld+json">{"@type":"Product","name":"Sac cabas","description":"Sac <b>souple</b>","offers":{"price":"12000","priceCurrency":"XOF"}}</script></body></html>`;
    const page = extractProductPage(html, "https://fournisseur.exemple/p/1");
    assert.equal(page.name, "Sac cabas");
    assert.equal(page.description, "Sac souple");
    assert.equal(page.price, "12000");
    assert.deepEqual(page.images, ["https://fournisseur.exemple/img/sac.jpg"]);
    assert.equal(guardClaims("Un sac élégant. Garanti 5 ans. Livré avec une pochette.", "sac"), "Un sac élégant. Livré avec une pochette.");
  });
});
