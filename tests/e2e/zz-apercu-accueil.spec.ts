import { expect, test, type Page } from "@playwright/test";

// TEMPORAIRE (relecture visuelle de la nouvelle page d'accueil) : captures d'écran
// imprimées en base64 dans le journal de la CI. À retirer avant fusion.

function dump(name: string, buf: Buffer) {
  const b64 = buf.toString("base64");
  const size = 20000;
  const total = Math.ceil(b64.length / size);
  for (let i = 0; i < total; i++) console.log(`@@IMG ${name} ${i + 1}/${total} ${b64.slice(i * size, (i + 1) * size)}`);
}

async function shot(page: Page, name: string, quality = 55) {
  dump(name, await page.screenshot({ type: "jpeg", quality }));
}

async function scrollShots(page: Page, prefix: string, quality: number) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const step = page.viewportSize()!.height - 60;
  let n = 0;
  for (let y = 0; y < height && n < 30; y += step, n++) {
    await page.evaluate((top: number) => window.scrollTo(0, top), y);
    await page.waitForTimeout(900);
    await shot(page, `${prefix}-${String(n).padStart(2, "0")}`, quality);
  }
}

test.describe("ordinateur", () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  test("héros : démonstration automatique, aperçu en direct, envoi", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e: Error) => errors.push(e.message));
    page.on("console", (m: { type(): string; text(): string }) => m.type() === "error" && errors.push(m.text()));
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await shot(page, "heros-0s");
    let elapsed = 0;
    for (const pause of [3500, 1500, 1500, 2000, 2500]) {
      await page.waitForTimeout(pause);
      elapsed += pause;
      await shot(page, `heros-auto-${elapsed}`);
    }
    // Le visiteur écrit : l'aperçu suit son texte.
    await page.locator("#prompt").click();
    await page.locator("#prompt").pressSequentially("Crée un site pour mon cabinet dentaire à Abidjan. Couleurs : bleu et blanc.", { delay: 15 });
    await page.waitForTimeout(1500);
    await shot(page, "heros-direct-construction");
    await page.waitForTimeout(3500);
    await shot(page, "heros-direct-fini");
    // Suggestion.
    await page.getByRole("button", { name: "Boutique", exact: true }).click();
    await page.waitForTimeout(4500);
    await shot(page, "heros-suggestion-boutique");
    console.log("@@ERREURS", JSON.stringify(errors));
    // Envoi : la description est conservée jusqu'à l'inscription.
    await page.getByRole("button", { name: "Générer mon site" }).first().click();
    await expect(page).toHaveURL(/\/inscription\?suite=/);
    expect(decodeURIComponent(decodeURIComponent(page.url()))).toContain("boutique en ligne de sacs");
  });

  test("page complète et récit au défilement", async ({ page }) => {
    await page.goto("/");
    await page.waitForTimeout(1000);
    await scrollShots(page, "bureau", 55);
  });
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  test("captures mobiles", async ({ page }) => {
    await page.goto("/");
    await page.waitForTimeout(6500);
    await shot(page, "mobile-heros-auto", 50);
    await scrollShots(page, "mobile", 50);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

test.describe("mouvements réduits", () => {
  test.use({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  test("héros statique", async ({ page }) => {
    await page.goto("/");
    await page.waitForTimeout(4000);
    await shot(page, "reduit-heros");
  });
});
