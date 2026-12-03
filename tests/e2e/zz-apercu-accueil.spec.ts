import { expect, test } from "@playwright/test";

// TEMPORAIRE (relecture visuelle de la nouvelle page d'accueil) : captures d'écran
// enregistrées dans test-results/, jointes aux rapports de la CI. À retirer avant fusion.

test("captures de la page d'accueil", async ({ page }, info) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await page.waitForTimeout(1500);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const step = page.viewportSize()!.height - 80;
  let n = 0;
  for (let y = 0; y < height && n < 24; y += step, n++) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(700);
    await page.screenshot({ path: info.outputPath(`vue-${String(n).padStart(2, "0")}.jpg`), type: "jpeg", quality: 70 });
  }
  // Démonstration : un autre onglet.
  await page.locator("#demo").scrollIntoViewIfNeeded();
  const tab = page.locator("#demo").getByRole("tab").nth(2);
  if (await tab.isVisible()) {
    await tab.click();
    await page.waitForTimeout(3500);
    await page.locator("#demo").screenshot({ path: info.outputPath("demo-ecole.jpg"), type: "jpeg", quality: 70 });
  }
  // Champ : validation puis redirection vers l'inscription avec la description conservée.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole("button", { name: "Générer mon site" }).first().click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  await page.locator("#prompt").fill("Boulangerie Le Bon Pain à Cotonou, pains et viennoiseries.");
  await page.getByRole("button", { name: "Générer mon site" }).first().click();
  await expect(page).toHaveURL(/\/inscription\?suite=/);
  expect(decodeURIComponent(page.url())).toContain("Boulangerie Le Bon Pain");
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  test("captures mobiles de la page d'accueil", async ({ page }, info) => {
    await page.goto("/");
    await page.waitForTimeout(1500);
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    let n = 0;
    for (let y = 0; y < height && n < 30; y += 760, n++) {
      await page.evaluate((top) => window.scrollTo(0, top), y);
      await page.waitForTimeout(600);
      await page.screenshot({ path: info.outputPath(`mobile-${String(n).padStart(2, "0")}.jpg`), type: "jpeg", quality: 60 });
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
