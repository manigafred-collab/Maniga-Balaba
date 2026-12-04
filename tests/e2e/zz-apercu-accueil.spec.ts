import { expect, test, type Page } from "@playwright/test";

// TEMPORAIRE : captures pour la relecture visuelle. À retirer avant fusion.
function dump(name: string, buf: Buffer) {
  const b64 = buf.toString("base64");
  const size = 20000;
  const total = Math.ceil(b64.length / size);
  for (let i = 0; i < total; i++) console.log(`@@IMG ${name} ${i + 1}/${total} ${b64.slice(i * size, (i + 1) * size)}`);
}
async function scrollShots(page: Page, prefix: string, max = 26) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const step = page.viewportSize()!.height - 60;
  for (let y = 0, n = 0; y < height && n < max; y += step, n++) {
    await page.evaluate((top: number) => window.scrollTo(0, top), y);
    await page.waitForTimeout(900);
    dump(`${prefix}-${String(n).padStart(2, "0")}`, await page.screenshot({ type: "jpeg", quality: 50 }));
  }
}
test.describe("ordinateur", () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  test("accueil", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e: Error) => errors.push(e.message));
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await scrollShots(page, "bureau");
    console.log("@@ERREURS accueil", JSON.stringify(errors));
  });
  test("essai", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e: Error) => errors.push(e.message));
    await page.goto("/");
    await page.getByRole("link", { name: "Restaurant" }).first().click();
    await expect(page).toHaveURL(/\/essai\?exemple=restaurant/);
    await page.waitForTimeout(1500);
    dump("essai-construction", await page.screenshot({ type: "jpeg", quality: 55 }));
    await page.waitForTimeout(4500);
    dump("essai-fini", await page.screenshot({ type: "jpeg", quality: 55 }));
    await page.getByRole("button", { name: "Téléphone" }).click();
    await page.waitForTimeout(1500);
    dump("essai-telephone", await page.screenshot({ type: "jpeg", quality: 55 }));
    await page.locator("#essai-description").fill("Crée un site pour ma pâtisserie « Douceurs de Lomé » à Lomé : gâteaux d'anniversaire sur commande. Couleurs : rose et chocolat.");
    await page.waitForTimeout(6500);
    dump("essai-direct", await page.screenshot({ type: "jpeg", quality: 55 }));
    await page.getByRole("link", { name: "Créer mon compte et continuer" }).click();
    await expect(page).toHaveURL(/\/inscription\?suite=/);
    expect(decodeURIComponent(decodeURIComponent(page.url()))).toContain("Douceurs de Lomé");
    console.log("@@ERREURS essai", JSON.stringify(errors));
  });
});
test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  test("accueil mobile", async ({ page }) => {
    await page.goto("/");
    await page.waitForTimeout(1000);
    await scrollShots(page, "mobile", 30);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
  test("essai mobile", async ({ page }) => {
    await page.goto("/essai?exemple=boutique");
    await page.waitForTimeout(6500);
    await scrollShots(page, "mobile-essai", 6);
  });
});
