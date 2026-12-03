import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import type { Repository } from "@/server/db";
import { CREDIT_COSTS, PLANS } from "@/config/plans";
import { HttpError } from "@/lib/http";
import { requireProject } from "@/server/auth/guard";
import { chatEdit, generateSite } from "@/server/services/generation";
import { addDomain, publish, resolvePublishedSite, rollbackPublication, unpublish, verifyDomain, verificationRecord } from "@/server/services/publishing";
import { deleteProject, listVersions, restoreVersion, saveDraft, saveVersion } from "@/server/services/projects";
import { receiveSubmission } from "@/server/services/forms";
import { applyOps } from "@/editor/operations";
import { createDiscount, createProduct, deleteProduct, getStoreForUser, listProductsForUser, publicCatalog, setMetaCapiToken, updateProduct, updateStoreSettings } from "@/server/services/store";
import { assignOrders, checkDiscount, createManualOrder, customerHistory, exportOrdersCsv, placePublicOrder, recordCall, recordVisit, salesDashboard, setOrderStatus, setOrdersCourier, setPhoneBlocked } from "@/server/services/orders";
import { addRemittance, courierBalances, createCourier } from "@/server/services/delivery";
import { runOnboardingEmails } from "@/server/services/onboarding";
import { subscribePush } from "@/server/services/push";
import { acceptInvitation, changeMemberRole, inviteMember, removeMember, teamOverview } from "@/server/services/team";
import { deleteAccount, signInWithGoogle } from "@/server/services/accounts";
import { makeUser, useRepo } from "../helpers";

const status = async (promise: Promise<unknown>): Promise<number> => {
  try {
    await promise;
    return 200;
  } catch (error) {
    if (error instanceof HttpError) return error.status;
    throw error;
  }
};

/**
 * Tests des services (autorisation, quotas, crédits, versions, publication)
 * exécutés sur une implémentation du dépôt : mémoire (tests unitaires) et
 * PostgreSQL (tests d'intégration).
 */
export function serviceSuite(label: string, setup: () => Promise<Repository>) {
  let repo: Repository;
  beforeEach(async () => {
    repo = await useRepo(await setup());
  });

  async function generated(prompt = "Restaurant de grillades à Abidjan") {
    const user = await makeUser(repo);
    const { project } = await generateSite(user, user.workspaceId, { prompt }, () => {});
    return { user, project };
  }

  describe("génération et crédits", () => {
    it("crée le site, sa première version et débite les crédits", async () => {
      const user = await makeUser(repo);
      const before = await repo.creditBalance(user.workspaceId);
      const { project, metrics } = await generateSite(user, user.workspaceId, { prompt: "Cabinet comptable à Douala" }, () => {});
      assert.equal(project.sector, "conseil");
      assert.equal(await repo.creditBalance(user.workspaceId), before - CREDIT_COSTS.expressGeneration);
      const versions = await listVersions(user, project.id);
      assert.equal(versions.versions.length, 1);
      const jobs = await repo.listJobs({ workspaceId: user.workspaceId, limit: 10 });
      assert.equal(jobs[0].status, "succeeded");
      assert.ok(metrics.completeMs >= metrics.firstPreviewMs);
    });

    it("respecte le nombre de sites de l'offre gratuite", async () => {
      const { user } = await generated();
      const limit = PLANS.free.limits.projects;
      for (let i = 1; i < limit; i++) await generateSite(user, user.workspaceId, { prompt: `Boutique ${i} à Dakar` }, () => {});
      assert.equal(await status(generateSite(user, user.workspaceId, { prompt: "Un site de trop" }, () => {})), 402);
    });

    it("refuse une génération sans crédits suffisants", async () => {
      const user = await makeUser(repo);
      const balance = await repo.creditBalance(user.workspaceId);
      await repo.addCreditEntry({ workspaceId: user.workspaceId, delta: -balance, reason: "adjustment", ref: "test:vide" });
      assert.equal(await status(generateSite(user, user.workspaceId, { prompt: "Salon de coiffure" }, () => {})), 402);
    });
  });

  describe("isolation entre clients (autorisation côté serveur)", () => {
    it("un autre client ne peut ni lire, ni modifier, ni publier, ni supprimer", async () => {
      const { project } = await generated();
      const intruder = await makeUser(repo);
      assert.equal(await status(requireProject(project.id, intruder.id, "viewer")), 404);
      assert.equal(await status(saveDraft(intruder, project.id, project.config)), 404);
      assert.equal(await status(listVersions(intruder, project.id)), 404);
      assert.equal(await status(saveVersion(intruder, project.id, "x")), 404);
      assert.equal(await status(publish(intruder, project.id, "pirate-site", "1.1.1.1")), 404);
      assert.equal(await status(chatEdit(intruder, project.id, "Mets le fond en noir", project.config.pages[0].id, project.config)), 404);
      assert.equal(await status(addDomain(intruder, project.id, "www.pirate.com")), 404);
      assert.equal(await status(deleteProject(intruder, project.id, project.name)), 404);
      // Générer dans l'espace de quelqu'un d'autre est refusé (et ne débite rien).
      assert.equal(await status(generateSite(intruder, project.workspaceId, { prompt: "Un site chez les autres" }, () => {})), 404);
    });

    it("un projet supprimé n'est plus accessible et son site est retiré", async () => {
      const { user, project } = await generated();
      await publish(user, project.id, "a-supprimer", "1.1.1.1");
      assert.equal(await status(deleteProject(user, project.id, "mauvais nom")), 400);
      await deleteProject(user, project.id, project.name);
      assert.equal(await status(requireProject(project.id, user.id, "viewer")), 404);
      assert.equal(await resolvePublishedSite({ subdomain: "a-supprimer" }), null);
    });
  });

  describe("brouillon, versions, restauration", () => {
    it("détecte une modification concurrente au lieu d'écraser", async () => {
      const { user, project } = await generated();
      const first = await saveDraft(user, project.id, project.config, project.updatedAt.toISOString());
      assert.equal(await status(saveDraft(user, project.id, project.config, project.updatedAt.toISOString())), 409);
      assert.equal(await status(saveDraft(user, project.id, project.config, first.updatedAt.toISOString())), 200);
    });

    it("refuse un brouillon invalide (lien dangereux) sans rien enregistrer", async () => {
      const { user, project } = await generated();
      const bad = structuredClone(project.config) as unknown as { pages: { sections: { primaryCta?: { href: string } }[] }[] };
      const hero = bad.pages[0].sections.find((s) => s.primaryCta);
      assert.ok(hero?.primaryCta);
      hero.primaryCta.href = "javascript:alert(1)";
      assert.equal(await status(saveDraft(user, project.id, bad)), 400);
    });

    it("restaure une version en sauvegardant d'abord l'état courant", async () => {
      const { user, project } = await generated();
      const page = project.config.pages[0];
      const changed = applyOps(project.config, [{ op: "setText", pageId: page.id, sectionId: page.sections[0].id, path: "title", value: "Titre modifié" }]);
      assert.ok(changed.ok);
      await saveDraft(user, project.id, changed.site);
      const { versions } = await listVersions(user, project.id);
      const initial = versions.at(-1)!;
      const restored = await restoreVersion(user, project.id, initial.id);
      assert.ok(restored);
      assert.notEqual((restored.config.pages[0].sections[0] as { title: string }).title, "Titre modifié");
      const after = await listVersions(user, project.id);
      assert.ok(after.versions.length >= 2, "l'état d'avant la restauration est conservé comme version");
    });
  });

  describe("publication", () => {
    it("exige une adresse e-mail confirmée", async () => {
      const user = await makeUser(repo, { verified: false });
      const { project } = await generateSite(user, user.workspaceId, { prompt: "Fleuriste à Lomé" }, () => {});
      assert.equal(await status(publish(user, project.id, "fleuriste-lome", "1.1.1.1")), 403);
    });

    it("publie une copie figée, dépublie, remet en ligne une version", async () => {
      const { user, project } = await generated();
      const pub = await publish(user, project.id, "chez-awa", "1.1.1.1");
      assert.equal(pub.status, "live");
      const live = await resolvePublishedSite({ subdomain: "chez-awa" });
      assert.ok(live);

      // Le brouillon modifié n'apparaît pas en ligne tant qu'on ne republie pas.
      const page = project.config.pages[0];
      const changed = applyOps(project.config, [{ op: "setText", pageId: page.id, sectionId: page.sections[0].id, path: "title", value: "Brouillon non publié" }]);
      assert.ok(changed.ok);
      await saveDraft(user, project.id, changed.site);
      const still = await resolvePublishedSite({ subdomain: "chez-awa" });
      assert.ok(!JSON.stringify(still?.site).includes("Brouillon non publié"));

      const other = await generated("Garage automobile à Cotonou");
      assert.equal(await status(publish(other.user, other.project.id, "chez-awa", "1.1.1.1")), 409);

      await unpublish(user, project.id, "1.1.1.1");
      assert.equal(await resolvePublishedSite({ subdomain: "chez-awa" }), null);

      const { versions } = await listVersions(user, project.id);
      await rollbackPublication(user, project.id, versions.at(-1)!.id, "1.1.1.1");
      assert.ok(await resolvePublishedSite({ subdomain: "chez-awa" }));
    });

    it("vérifie un domaine personnel par enregistrement TXT", async () => {
      const { user, project } = await generated();
      await repo.upsertSubscription({ workspaceId: user.workspaceId, planId: "starter", status: "active", provider: "manual", providerRef: null, currentPeriodEnd: null });
      const domain = await addDomain(user, project.id, "https://www.chez-awa.com/");
      assert.equal(domain.hostname, "www.chez-awa.com");
      const record = verificationRecord(domain);
      const wrong = await verifyDomain(user, project.id, domain.id, async () => [["autre-valeur"]]);
      assert.equal(wrong.status, "pending");
      const ok = await verifyDomain(user, project.id, domain.id, async (name) => (name === record.name ? [[record.value]] : []));
      assert.equal(ok.status, "verified");
    });

    it("refuse les domaines personnels sur l'offre gratuite", async () => {
      const { user, project } = await generated();
      assert.equal(await status(addDomain(user, project.id, "www.exemple-gratuit.com")), 402);
    });

    it("reçoit les messages du formulaire et filtre les robots", async () => {
      const { user, project } = await generated();
      await publish(user, project.id, "formulaire-test", "1.1.1.1");
      const form = new FormData();
      form.set("name", "Awa");
      form.set("reply", "awa@exemple.test");
      form.set("message", "Bonjour, êtes-vous ouverts dimanche ?");
      await receiveSubmission(project.id, form, "2.2.2.2");
      const robot = new FormData();
      for (const [k, v] of form) robot.set(k, v);
      robot.set("website", "http://spam.example");
      assert.equal(await status(receiveSubmission(project.id, robot, "3.3.3.3")), 400);
      assert.equal((await repo.listSubmissions(project.id)).length, 1);
    });
  });

  describe("assistant de modification", () => {
    it("propose sans appliquer, et rend le crédit si rien n'est proposé", async () => {
      const { user, project } = await generated();
      const before = await repo.creditBalance(user.workspaceId);
      const result = await chatEdit(user, project.id, "Mets la couleur principale en vert", project.config.pages[0].id, project.config);
      assert.ok(result.preview);
      const saved = await requireProject(project.id, user.id, "viewer");
      assert.deepEqual(saved.project.config, project.config, "le site enregistré n'a pas changé");

      const balanceAfterProposal = await repo.creditBalance(user.workspaceId);
      const nothing = await chatEdit(user, project.id, "Écris un poème sur la mer", project.config.pages[0].id, project.config);
      assert.equal(nothing.preview, null);
      assert.equal(await repo.creditBalance(user.workspaceId), balanceAfterProposal);
      assert.ok(balanceAfterProposal <= before);
    });
  });

  describe(`contrat du dépôt (${label})`, () => {
    it("numérote les versions sans doublon, même en parallèle", async () => {
      const { user, project } = await generated();
      await Promise.all(Array.from({ length: 6 }, (_, i) => repo.createVersion({ projectId: project.id, config: project.config, label: `v${i}`, source: "manual", createdBy: user.id })));
      const numbers = (await repo.listVersions(project.id)).map((v) => v.number).sort((a, b) => a - b);
      assert.deepEqual(numbers, Array.from({ length: 7 }, (_, i) => i + 1));
    });

    it("n'enregistre qu'une fois un mouvement de crédits ou un paiement (idempotence)", async () => {
      const user = await makeUser(repo);
      const ref = `test:${randomUUID()}`;
      assert.equal((await repo.addCreditEntry({ workspaceId: user.workspaceId, delta: 10, reason: "purchase", ref })).created, true);
      assert.equal((await repo.addCreditEntry({ workspaceId: user.workspaceId, delta: 10, reason: "purchase", ref })).created, false);
      const payment = { workspaceId: user.workspaceId, provider: "stripe" as const, providerRef: `pi_${randomUUID()}`, kind: "credits" as const, amountMinor: 500, currency: "eur", status: "paid" as const };
      assert.equal((await repo.recordPayment(payment)).created, true);
      assert.equal((await repo.recordPayment(payment)).created, false);
    });

    it("consomme un jeton une seule fois", async () => {
      const user = await makeUser(repo);
      await repo.createAuthToken({ userId: user.id, kind: "reset", tokenHash: "h-" + randomUUID(), expiresAt: new Date(Date.now() + 60_000) });
      const hash = "h2-" + randomUUID();
      await repo.createAuthToken({ userId: user.id, kind: "reset", tokenHash: hash, expiresAt: new Date(Date.now() + 60_000) });
      assert.ok(await repo.consumeAuthToken(hash, "reset"));
      assert.equal(await repo.consumeAuthToken(hash, "reset"), null);
      const expired = "h3-" + randomUUID();
      await repo.createAuthToken({ userId: user.id, kind: "reset", tokenHash: expired, expiresAt: new Date(Date.now() - 1000) });
      assert.equal(await repo.consumeAuthToken(expired, "reset"), null);
    });

    it("compte les appels IA réels pour le plafond journalier", async () => {
      const user = await makeUser(repo);
      const call = { workspaceId: user.workspaceId, jobId: null, provider: "anthropic" as const, model: "m", task: "copy" as const, inputTokens: 100, outputTokens: 50, latencyMs: 1000, costUsd: 0.25, ok: true, fallbackUsed: false, attempts: 1 };
      await repo.recordAICalls([call, call, { ...call, provider: "mock" as const, costUsd: null }]);
      const usage = await repo.aiUsageSince(new Date(Date.now() - 60_000));
      assert.equal(usage.calls, 2);
      assert.ok(Math.abs(usage.costUsd - 0.5) < 1e-6);
    });
  });

  describe("boutique", () => {
    const later: Promise<unknown>[] = [];
    const defer = (task: () => Promise<unknown>) => void later.push(task());
    const visitor = (ip = randomUUID()) => ({ ip, userAgent: "Mozilla/5.0 (Linux; Android 14) Mobile", defer });

    async function shop() {
      const { user, project } = await generated("Boutique de sacs à main et bijoux à Abidjan");
      const sac = await createProduct(user, project.id, { name: "Sac cabas cuir", price: 15000, compareAtPrice: 20000, stock: 5, offers: [{ quantity: 2, price: 27000, label: "2 sacs" }], options: [{ name: "Couleur", values: ["Noir", "Camel"] }] });
      const bague = await createProduct(user, project.id, { name: "Bague dorée", price: 5000 });
      return { user, project, sac, bague };
    }

    const order = (productId: string, quantity = 1, extra: Record<string, unknown> = {}) => ({
      items: [{ productId, quantity, options: { Couleur: "Noir" } }],
      fields: { name: "Awa Koné", phone: "07 08 09 10 11", city: "Cocody", address: "Riviera 2" },
      ...extra,
    });

    it("gère les produits avec les droits du site", async () => {
      const { user, project, sac } = await shop();
      const intruder = await makeUser(repo);
      assert.equal(await status(createProduct(intruder, project.id, { name: "Pirate", price: 1 })), 404);
      assert.equal(await status(updateProduct(intruder, project.id, sac.id, { name: "Pirate", price: 1 })), 404);
      const twin = await createProduct(user, project.id, { name: "Sac cabas cuir", price: 1000 });
      assert.equal(twin.slug, "sac-cabas-cuir-2");
      assert.equal(await status(createProduct(user, project.id, { name: "Prix barré faux", price: 1000, compareAtPrice: 900 })), 400);
      assert.equal(await status(createProduct(user, project.id, { name: "Image piégée", price: 1, images: ["javascript:alert(1)"] })), 400);
      await updateProduct(user, project.id, twin.id, { name: "Brouillon", price: 1000, status: "draft" });
      const catalog = await publicCatalog(project.id);
      assert.deepEqual(catalog.products.map((p) => p.name), ["Sac cabas cuir", "Bague dorée"]);
      assert.ok(!("stock" in catalog.products[0]));
      await deleteProduct(user, project.id, twin.id);
      assert.equal((await listProductsForUser(user, project.id)).length, 2);
    });

    it("refuse les commandes tant que le site n'est pas publié", async () => {
      const { project, sac } = await shop();
      assert.equal(await status(placePublicOrder(project.id, order(sac.id), visitor())), 404);
    });

    it("calcule le total côté serveur : offre, réduction, livraison, stock, numérotation", async () => {
      const { user, project, sac, bague } = await shop();
      await publish(user, project.id, "isa-test", "1.1.1.1");
      const { settings } = await getStoreForUser(user, project.id);
      await updateStoreSettings(user, project.id, { ...settings, shipping: { ...settings.shipping, mode: "flat", flatFee: 2000 } });
      await createDiscount(user, project.id, { code: "bienvenue", type: "percent", value: 10, maxUses: 1 });

      const first = await placePublicOrder(project.id, order(sac.id, 2, { discountCode: "BIENVENUE", total: 1 }), visitor());
      // 2 sacs = offre à 27 000 ; −10 % = −2 700 ; + 2 000 de livraison.
      assert.equal(first.number, 1);
      assert.equal(first.total, 27000 - 2700 + 2000);
      const second = await placePublicOrder(project.id, { ...order(bague.id), items: [{ productId: bague.id, quantity: 3, options: {} }] }, visitor());
      assert.equal(second.number, 2);
      assert.equal(second.total, 15000 + 2000);
      assert.equal(await status(placePublicOrder(project.id, order(sac.id, 1, { discountCode: "BIENVENUE" }), visitor())), 400);
      assert.equal(await status(placePublicOrder(project.id, order(sac.id, 4), visitor())), 409);
      assert.equal(await status(placePublicOrder(project.id, { ...order(sac.id), items: [{ productId: sac.id, quantity: 1, options: { Couleur: "Rose" } }] }, visitor())), 400);
      assert.equal(await status(placePublicOrder(project.id, { ...order(sac.id), fields: { name: "Robot" } }, visitor())), 400);
      assert.equal(await status(placePublicOrder(project.id, { ...order(sac.id), website: "spam" }, visitor())), 400);
      assert.equal((await repo.getProduct(sac.id))!.stock, 3);
      assert.deepEqual(await checkDiscount(project.id, { code: "bienvenue", subtotal: 10000 }, "9.9.9.9"), { amount: 0, problem: "Ce code promo a atteint sa limite d'utilisation." });
      await Promise.allSettled(later);
    });

    it("applique les zones de livraison et la livraison offerte", async () => {
      const { user, project, bague } = await shop();
      await publish(user, project.id, "zones-test", "1.1.1.1");
      const { settings } = await getStoreForUser(user, project.id);
      await updateStoreSettings(user, project.id, { ...settings, shipping: { mode: "zones", flatFee: 0, zones: [{ name: "Cocody", fee: 1000 }, { name: "Yopougon", fee: 1500 }], freeAbove: 20000, note: "" } });
      const near = await placePublicOrder(project.id, { ...order(bague.id), items: [{ productId: bague.id, quantity: 1, options: {} }] }, visitor());
      assert.equal(near.total, 6000);
      const free = await placePublicOrder(project.id, { ...order(bague.id), items: [{ productId: bague.id, quantity: 4, options: {} }] }, visitor());
      assert.equal(free.total, 20000);
      assert.equal(await status(placePublicOrder(project.id, { ...order(bague.id), items: [{ productId: bague.id, quantity: 1, options: {} }], fields: { name: "A", phone: "0102030405", city: "Paris" } }, visitor())), 400);
    });

    it("rend le stock à l'annulation et le reprend à la réactivation", async () => {
      const { user, project, sac } = await shop();
      await publish(user, project.id, "stock-test", "1.1.1.1");
      await placePublicOrder(project.id, order(sac.id, 2), visitor());
      const { orders } = await repo.listOrders(project.id, { limit: 10, offset: 0 });
      assert.equal((await repo.getProduct(sac.id))!.stock, 3);
      await setOrderStatus(user, project.id, orders[0].id, "cancelled", defer);
      assert.equal((await repo.getProduct(sac.id))!.stock, 5);
      const back = await setOrderStatus(user, project.id, orders[0].id, "confirmed", defer);
      assert.equal((await repo.getProduct(sac.id))!.stock, 3);
      assert.deepEqual(back.history.map((h) => h.status), ["pending", "cancelled", "confirmed"]);
      const viewer = await makeUser(repo);
      assert.equal(await status(setOrderStatus(viewer, project.id, orders[0].id, "delivered", defer)), 404);
      const delivered = await setOrderStatus(user, project.id, orders[0].id, "delivered", defer);
      assert.equal(delivered.paid, true);
      await Promise.allSettled(later);
    });

    it("saisit une commande à la main et exporte un CSV sans formule exécutable", async () => {
      const { user, project, bague } = await shop();
      const manual = await createManualOrder(user, project.id, { items: [{ productId: bague.id, quantity: 2 }], customer: { name: "=HYPERLINK(\"x\")", phone: "+225 0700000000" }, shipping: 0 });
      assert.equal(manual.source, "manual");
      assert.equal(manual.status, "confirmed");
      assert.equal(manual.total, 10000);
      const { csv } = await exportOrdersCsv(user, project.id, {});
      assert.ok(csv.includes("'=HYPERLINK"));
      assert.ok(!/;=HYPERLINK/.test(csv));
    });

    it("compte les visites sans robots et calcule le tableau de bord", async () => {
      const { user, project, bague } = await shop();
      await publish(user, project.id, "stats-test", "1.1.1.1");
      await recordVisit(project.id, { ip: "5.5.5.5", userAgent: "Mozilla/5.0" });
      await recordVisit(project.id, { ip: "5.5.5.5", userAgent: "Mozilla/5.0" });
      await recordVisit(project.id, { ip: "6.6.6.6", userAgent: "Mozilla/5.0" });
      await recordVisit(project.id, { ip: "7.7.7.7", userAgent: "Googlebot/2.1" });
      await placePublicOrder(project.id, { ...order(bague.id), items: [{ productId: bague.id, quantity: 1, options: {} }] }, visitor());
      const board = await salesDashboard(user, project.id, 7);
      assert.equal(board.visitors, 2);
      assert.equal(board.views, 3);
      assert.equal(board.orders, 1);
      assert.equal(board.conversionRate, 0.5);
      assert.equal(board.byDay.length, 7);
      assert.equal(board.topProducts[0].name, "Bague dorée");
    });

    it("numérote sans doublon et ne vend jamais plus que le stock, même en parallèle", async () => {
      const { user, project, sac } = await shop();
      await publish(user, project.id, "parallele-test", "1.1.1.1");
      const results = await Promise.allSettled(Array.from({ length: 7 }, () => placePublicOrder(project.id, order(sac.id), visitor())));
      const ok = results.filter((r) => r.status === "fulfilled").map((r) => (r as PromiseFulfilledResult<{ number: number }>).value.number);
      assert.equal(ok.length, 5);
      assert.deepEqual([...ok].sort((a, b) => a - b), [1, 2, 3, 4, 5]);
      assert.equal((await repo.getProduct(sac.id))!.stock, 0);
      assert.equal((await publicCatalog(project.id)).products.find((p) => p.id === sac.id)!.available, false);
    });

    it("garde le jeton Meta côté serveur", async () => {
      const { user, project } = await shop();
      await setMetaCapiToken(user, project.id, "EAAB" + "x".repeat(40));
      const view = await getStoreForUser(user, project.id);
      assert.equal(view.hasMetaCapiToken, true);
      assert.ok(!JSON.stringify(view).includes("EAAB"));
      const stored = await repo.getStore(project.id);
      assert.ok(stored!.secrets.metaCapiToken.length > 0);
    });
  });

  describe("équipe", () => {
    it("invite, accepte avec la bonne adresse et applique les rôles", async () => {
      const owner = await makeUser(repo);
      await repo.upsertSubscription({ workspaceId: owner.workspaceId, planId: "pro", status: "active", provider: "manual", providerRef: null, currentPeriodEnd: null });
      const { project } = await generateSite(owner, owner.workspaceId, { prompt: "Boutique de chaussures à Dakar" }, () => {});
      const guest = await makeUser(repo);
      const stranger = await makeUser(repo);
      const { link } = await inviteMember(owner, owner.workspaceId, { email: guest.email, role: "viewer" });
      const token = new URL(link).searchParams.get("jeton")!;
      assert.equal(await status(acceptInvitation(stranger, token)), 403);
      await acceptInvitation(guest, token);
      assert.equal(await status(acceptInvitation(guest, token)), 410);
      assert.equal(await status(createProduct(guest, project.id, { name: "Lecture seule", price: 1 })), 403);
      await changeMemberRole(owner, owner.workspaceId, guest.id, "editor");
      assert.ok(await createProduct(guest, project.id, { name: "Autorisé", price: 1 }));
      assert.equal(await status(inviteMember(guest, owner.workspaceId, { email: "x@exemple.test", role: "editor" })), 403);
      const team = await teamOverview(owner, owner.workspaceId);
      assert.equal(team.members.length, 2);
      await removeMember(owner, owner.workspaceId, guest.id);
      assert.equal(await status(createProduct(guest, project.id, { name: "Retiré", price: 1 })), 404);
    });

    it("respecte la limite de membres de l'offre", async () => {
      const owner = await makeUser(repo);
      await inviteMember(owner, owner.workspaceId, { email: "un@exemple.test", role: "editor" });
      assert.equal(await status(inviteMember(owner, owner.workspaceId, { email: "deux@exemple.test", role: "editor" })), 402);
    });
  });

  describe("compte : Google et suppression", () => {
    it("connecte avec Google et neutralise un compte non confirmé créé par un tiers", async () => {
      const squatter = await makeUser(repo, { verified: false, email: "victime@exemple.test" });
      const before = (await repo.getUserById(squatter.id))!.passwordHash;
      const user = await signInWithGoogle({ email: "Victime@exemple.test", name: "Victime", ip: "4.4.4.4" });
      assert.equal(user.id, squatter.id);
      assert.ok(user.emailVerifiedAt);
      assert.notEqual(user.passwordHash, before);
      const fresh = await signInWithGoogle({ email: "nouveau@exemple.test", name: "Nouveau", ip: "4.4.4.5" });
      assert.equal((await repo.listWorkspacesForUser(fresh.id)).length, 1);
    });

    it("supprime le compte : sites dépubliés, données personnelles effacées", async () => {
      const { user, project } = await generated("Salon de coiffure à Lomé");
      await publish(user, project.id, "salon-supprime", "1.1.1.1");
      assert.equal(await status(deleteAccount(user, { password: "faux-mot-de-passe", confirm: user.email, ip: "1.1.1.1" })), 400);
      assert.equal(await status(deleteAccount(user, { password: "un-mot-de-passe-solide", confirm: "autre@exemple.test", ip: "1.1.1.1" })), 400);
      await deleteAccount(user, { password: "un-mot-de-passe-solide", confirm: user.email, ip: "1.1.1.1" });
      const gone = (await repo.getUserById(user.id))!;
      assert.equal(gone.disabled, true);
      assert.ok(!gone.email.includes(user.email));
      assert.equal(await repo.getProject(project.id), null);
      assert.equal((await repo.getPublication(project.id))?.status, "unpublished");
      assert.equal(await repo.getUserByEmail(user.email), null);
    });
  });

  describe("confirmation, anti-fraude et livreurs", () => {
    const later: Promise<unknown>[] = [];
    const defer = (task: () => Promise<unknown>) => void later.push(task());
    const visitor = () => ({ ip: randomUUID(), userAgent: "Mozilla/5.0", defer });

    async function shopWithOrders() {
      const { user, project } = await generated("Boutique de chaussures à Lomé");
      const shoe = await createProduct(user, project.id, { name: "Baskets", price: 20000 });
      await publish(user, project.id, `chaussures-${randomUUID().slice(0, 6)}`, "1.1.1.1");
      const order = (phone: string) => ({ items: [{ productId: shoe.id, quantity: 1, options: {} }], fields: { name: "Kofi", phone, city: "Lomé" } });
      return { user, project, shoe, order };
    }

    it("signale les doublons, refuse les numéros bloqués et montre l'historique du client", async () => {
      const { user, project, order } = await shopWithOrders();
      const a = await placePublicOrder(project.id, order("+228 90 11 22 33"), visitor());
      await placePublicOrder(project.id, order("90112233"), visitor());
      const { orders } = await repo.listOrders(project.id, { limit: 10, offset: 0 });
      const second = orders.find((o) => o.number === 2)!;
      assert.deepEqual(second.flags, ["doublon"]);
      const first = orders.find((o) => o.number === a.number)!;
      await setOrderStatus(user, project.id, first.id, "cancelled", defer);
      const history = await customerHistory(user, project.id, second.id);
      assert.equal(history.total, 1);
      assert.equal(history.refused, 1);
      await setPhoneBlocked(user, project.id, second.id, true);
      assert.equal(await status(placePublicOrder(project.id, order("00228 90 11 22 33"), visitor())), 403);
      await setPhoneBlocked(user, project.id, second.id, false);
      assert.ok(await placePublicOrder(project.id, order("90 11 22 33"), visitor()));
      await Promise.allSettled(later);
    });

    it("note les appels, met les rappels en tête de file et compte les confirmations par membre", async () => {
      const { user, project, order } = await shopWithOrders();
      for (const p of ["91000001", "91000002", "91000003"]) await placePublicOrder(project.id, order(p), visitor());
      const { orders } = await repo.listOrders(project.id, { limit: 10, offset: 0 });
      const byNumber = (n: number) => orders.find((o) => o.number === n)!;
      const unreachable = await recordCall(user, project.id, byNumber(1).id, { outcome: "unreachable" });
      assert.equal(unreachable.confirmation.attempts, 1);
      assert.equal(unreachable.assignee, user.id);
      await recordCall(user, project.id, byNumber(3).id, { outcome: "callback", callbackAt: new Date(Date.now() + 3_600_000).toISOString(), note: "Après 18 h" });
      const queue = await repo.listOrders(project.id, { queue: true, limit: 10, offset: 0 });
      assert.deepEqual(queue.orders.map((o) => o.number), [3, 2, 1]);
      await setOrderStatus(user, project.id, byNumber(2).id, "confirmed", defer);
      const board = await salesDashboard(user, project.id, 7);
      assert.equal(board.team[0].confirmed, 1);
      assert.equal(board.team[0].calls, 2);
      const stranger = await makeUser(repo);
      assert.equal(await status(assignOrders(user, project.id, [byNumber(1).id], stranger.id)), 400);
      await Promise.allSettled(later);
    });

    it("suit l'argent encaissé par chaque livreur", async () => {
      const { user, project, order } = await shopWithOrders();
      await placePublicOrder(project.id, order("92000001"), visitor());
      await placePublicOrder(project.id, order("92000002"), visitor());
      const ids = (await repo.listOrders(project.id, { limit: 10, offset: 0 })).orders.map((o) => o.id);
      const courier = await createCourier(user, project.id, { name: "Yao", phone: "90 00 00 00" });
      await setOrdersCourier(user, project.id, ids, courier.id);
      await setOrderStatus(user, project.id, ids[0], "delivered", defer);
      await setOrderStatus(user, project.id, ids[1], "shipped", defer);
      await addRemittance(user, project.id, courier.id, { amount: 15000, note: "Versement du soir" });
      const { rows } = await courierBalances(user, project.id);
      assert.equal(rows[0].collected, 20000 + 0);
      assert.equal(rows[0].remitted, 15000);
      assert.equal(rows[0].due, 5000);
      assert.equal(rows[0].inProgress, 1);
      const intruder = await makeUser(repo);
      assert.equal(await status(courierBalances(intruder, project.id)), 404);
      await Promise.allSettled(later);
    });
  });

  describe("accueil et notifications", () => {
    it("envoie chaque conseil une seule fois et respecte le refus", async () => {
      const user = await makeUser(repo);
      const old = new Date(Date.now() - 2 * 86_400_000);
      // PostgreSQL : l'inscription date d'il y a deux jours ; mémoire : on avance l'horloge du passage.
      const pg = (repo as unknown as { sql?: (s: TemplateStringsArray, ...v: unknown[]) => Promise<unknown> }).sql;
      if (pg) await pg`update users set created_at = ${old} where id = ${user.id}`;
      const now = pg ? Date.now() : Date.now() + 2 * 86_400_000;
      const first = await runOnboardingEmails(now);
      assert.ok(first.sent >= 1);
      assert.deepEqual(await repo.onboardingKinds(user.id), ["tip-site"]);
      await runOnboardingEmails(now);
      assert.deepEqual(await repo.onboardingKinds(user.id), ["tip-site"]);
    });

    it("n'accepte que les services push des navigateurs", async () => {
      const user = await makeUser(repo);
      const keys = { p256dh: "B" + "A".repeat(86), auth: "AAAAAAAAAAAAAAAAAAAAAA" };
      assert.equal(await status(subscribePush(user, { endpoint: "https://evil.example/push", keys }, "test")), 400);
      await subscribePush(user, { endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys }, "test");
      assert.equal((await repo.listPushSubscriptions([user.id])).length, 1);
    });
  });
}
