import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { applyOps } from "@/editor/operations";
import { generationStats, percentile } from "@/server/services/stats";
import { publishedMetadata, robotsTxt, sitemapXml, structuredData } from "@/server/services/seo";
import { demoSite } from "@/templates";

describe("référencement des sites publiés", () => {
  it("ne met dans les données structurées que ce que le client a fourni", () => {
    const site = demoSite("restaurant");
    const empty = applyOps(site, [{ op: "setContact", email: "", phone: "", whatsapp: "", address: "", hours: "" }]);
    assert.ok(empty.ok);
    const data = structuredData(empty.site, { subdomain: "chez-awa" });
    assert.equal(data["@type"], "Restaurant");
    for (const key of ["telephone", "email", "address", "aggregateRating", "review", "award"]) assert.ok(!(key in data), key);

    const filled = applyOps(site, [{ op: "setContact", phone: "+221 77 000 00 00" }]);
    assert.ok(filled.ok);
    assert.equal(structuredData(filled.site, { subdomain: "chez-awa" }).telephone, "+221 77 000 00 00");
  });

  it("produit titre, description, adresse canonique, plan du site et robots.txt", () => {
    const site = demoSite("conseil");
    const page = site.pages[1];
    const meta = publishedMetadata(site, page, { hostname: "www.exemple.com" });
    assert.equal((meta.alternates as { canonical: string }).canonical, `https://www.exemple.com/${page.slug}`);
    assert.ok(typeof meta.description === "string" && meta.description.length > 0);
    const xml = sitemapXml(site, { hostname: "www.exemple.com" }, new Date("2026-01-01T00:00:00Z"));
    assert.equal((xml.match(/<url>/g) ?? []).length, site.pages.length);
    assert.match(robotsTxt({ hostname: "www.exemple.com" }), /Sitemap: https:\/\/www\.exemple\.com\/sitemap\.xml/);
  });
});

describe("mesures de génération", () => {
  it("calcule médiane et 95e centile", () => {
    assert.equal(percentile([], 50), null);
    assert.equal(percentile([10, 20, 30, 40, 50], 50), 30);
    assert.equal(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 100], 95), 100);
  });

  it("résume les générations réussies et échouées", () => {
    const base = { id: "j", workspaceId: "w", projectId: null, userId: "u", kind: "express" as const, prompt: "p", createdAt: new Date(), finishedAt: new Date(), error: null };
    const ok = (completeMs: number) => ({ ...base, status: "succeeded" as const, metrics: { firstEventMs: 5, firstPreviewMs: 800, completeMs, provider: "mock", simulated: true, degraded: false, sector: "restaurant", sectorConfidence: 1, calls: [], costUsd: null } });
    const stats = generationStats([ok(20_000), ok(40_000), ok(130_000), { ...base, status: "failed" as const, metrics: null, error: "x" }] as never);
    assert.equal(stats.total, 4);
    assert.equal(stats.succeeded, 3);
    assert.equal(stats.completeP50, 40_000);
    assert.ok(stats.under120s !== null && Math.abs(stats.under120s - 2 / 3) < 1e-9);
  });
});
