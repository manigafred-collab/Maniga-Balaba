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
}
