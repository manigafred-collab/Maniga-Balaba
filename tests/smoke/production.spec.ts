import { expect, test } from "@playwright/test";

// Vérification du site en ligne, en lecture seule : aucun compte créé, rien
// d'enregistré. Lancée à la main (onglet Actions → « Vérifier le site en ligne »).

function dump(name: string, buf: Buffer) {
  const b64 = buf.toString("base64");
  const size = 20000;
  const total = Math.ceil(b64.length / size);
  for (let i = 0; i < total; i++) console.log(`@@IMG ${name} ${i + 1}/${total} ${b64.slice(i * size, (i + 1) * size)}`);
}

test("accueil", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e: Error) => errors.push(e.message));
  const res = await page.goto("/");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Décrivez votre idée. L'IA crée votre site.");
  await expect(page.getByRole("link", { name: /Je génère mon site/ }).first()).toHaveAttribute("href", "/essai");
  await expect(page.getByRole("navigation", { name: "Essayer pour un métier" }).getByRole("link")).toHaveCount(8);
  for (const title of ["Zéro faux avis", "Protégez vos commandes", "Trois façons", "Vos questions"]) {
    await expect(page.getByRole("heading", { name: new RegExp(title) }).first()).toBeAttached();
  }
  await expect(page.getByText("Puis-je essayer sans créer de compte ?")).toBeAttached();
  await expect(page.locator("#tarifs")).toHaveCount(0);
  await page.waitForTimeout(1500);
  dump(`prod-accueil-${info.project.name}`, await page.screenshot({ type: "jpeg", quality: 55 }));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test("essai sans compte", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e: Error) => errors.push(e.message));
  await page.goto("/essai?exemple=restaurant");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Voyez votre site");
  // L'aperçu se construit section par section avant que la suite soit proposée.
  const cta = page.getByRole("link", { name: /Créer mon compte et continuer/ });
  await expect(cta).toBeVisible({ timeout: 25_000 });
  const href = (await cta.getAttribute("href")) ?? "";
  expect(href).toContain("/inscription?suite=");
  expect(decodeURIComponent(decodeURIComponent(href))).toContain("restaurant à Abidjan");
  dump(`prod-essai-${info.project.name}`, await page.screenshot({ type: "jpeg", quality: 55 }));
  await cta.click();
  await expect(page).toHaveURL(/\/inscription\?suite=/);
  expect(errors).toEqual([]);
});

test("anciennes adresses et pages publiques", async ({ page, request }) => {
  await page.goto("/tarifs");
  await expect(page).toHaveURL(/\/connexion\?suite=%2Fapp%2Fabonnement/);
  for (const path of ["/fonctionnalites", "/modeles", "/exemples", "/faq", "/contact", "/legal/conditions", "/legal/confidentialite", "/legal/mentions-legales", "/api/health"]) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
  }
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/essai");
  expect(sitemap).not.toContain("/tarifs");
});
