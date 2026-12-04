import { expect, test } from "@playwright/test";

// Pages publiques et démonstrations de modèles, sur ordinateur et sur mobile :
// elles s'affichent, ont un titre principal et ne débordent pas horizontalement.

const pages = ["/", "/fonctionnalites", "/modeles", "/faq", "/modeles/restaurant", "/modeles/avocat", "/modeles/ecommerce"];

for (const path of pages) {
  test(`affiche ${path}`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

test("l'espace client exige une connexion", async ({ page }) => {
  await page.goto("/app");
  await expect(page).toHaveURL(/\/connexion/);
});

test("l'administration n'est pas visible d'un visiteur", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/connexion/);
});

test("le titre de l'accueil se lit avec ses espaces", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Décrivez votre idée. L'IA crée votre site.");
});

test("l'ancienne page des tarifs mène aux offres après connexion", async ({ page }) => {
  await page.goto("/tarifs");
  await expect(page).toHaveURL(/\/connexion\?suite=%2Fapp%2Fabonnement/);
});
