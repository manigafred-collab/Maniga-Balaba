import { expect, test, type Page } from "@playwright/test";

// TEMPORAIRE : captures pour la relecture visuelle. À retirer avant fusion.
function dump(name: string, buf: Buffer) {
  const b64 = buf.toString("base64");
  const size = 20000;
  const total = Math.ceil(b64.length / size);
  for (let i = 0; i < total; i++) console.log(`@@IMG ${name} ${i + 1}/${total} ${b64.slice(i * size, (i + 1) * size)}`);
}
async function scrollShots(page: Page, prefix: string) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const step = page.viewportSize()!.height - 60;
  for (let y = 0, n = 0; y < height && n < 22; y += step, n++) {
    await page.evaluate((top: number) => window.scrollTo(0, top), y);
    await page.waitForTimeout(900);
    dump(`${prefix}-${String(n).padStart(2, "0")}`, await page.screenshot({ type: "jpeg", quality: 50 }));
  }
}
test.describe("ordinateur", () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  test("accueil", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e: Error) => errors.push(e.message));
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await page.waitForTimeout(7000);
    dump("heros-7s", await page.screenshot({ type: "jpeg", quality: 55 }));
    await scrollShots(page, "bureau");
    console.log("@@ERREURS", JSON.stringify(errors));
  });
});
test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  test("accueil mobile", async ({ page }) => {
    await page.goto("/");
    await page.waitForTimeout(1500);
    await scrollShots(page, "mobile");
  });
});
