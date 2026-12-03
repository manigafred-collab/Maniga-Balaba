import { expect, test, type Page } from "@playwright/test";

// TEMPORAIRE (relecture visuelle de la nouvelle page d'accueil) : captures d'écran
// imprimées en base64 dans le journal de la CI. À retirer avant fusion.

function dump(name: string, buf: Buffer) {
  const b64 = buf.toString("base64");
  const size = 20000;
  const total = Math.ceil(b64.length / size);
  for (let i = 0; i < total; i++) console.log(`@@IMG ${name} ${i + 1}/${total} ${b64.slice(i * size, (i + 1) * size)}`);
}

async function overflowing(page: Page) {
  return page.evaluate(() => {
    const max = document.documentElement.clientWidth;
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll("body *"))) {
      const r = el.getBoundingClientRect();
      const parent = el.parentElement?.getBoundingClientRect();
      if (r.right > max + 0.5 && (!parent || parent.right <= max + 0.5)) {
        out.push(`${el.tagName.toLowerCase()}.${String(el.getAttribute("class") ?? "").slice(0, 140)} right=${Math.round(r.right)} width=${Math.round(r.width)}`);
      }
    }
    return out.slice(0, 15);
  });
}

async function captures(page: Page, prefix: string, quality: number) {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await page.waitForTimeout(1500);
  console.log(`@@OVERFLOW ${prefix}`, JSON.stringify(await overflowing(page)));
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const step = page.viewportSize()!.height - 60;
  let n = 0;
  for (let y = 0; y < height && n < 26; y += step, n++) {
    await page.evaluate((top: number) => window.scrollTo(0, top), y);
    await page.waitForTimeout(700);
    dump(`${prefix}-${String(n).padStart(2, "0")}`, await page.screenshot({ type: "jpeg", quality }));
  }
}

test.describe("ordinateur", () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  test("captures de la page d'accueil", async ({ page }) => {
    await captures(page, "bureau", 55);
    const tab = page.locator("#demo").getByRole("tab").nth(2);
    await tab.scrollIntoViewIfNeeded();
    await tab.click();
    await page.waitForTimeout(3500);
    dump("demo-ecole", await page.locator("#demo").screenshot({ type: "jpeg", quality: 55 }));
    // Champ : validation puis redirection vers l'inscription avec la description conservée.
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole("button", { name: "Générer mon site" }).first().click();
    await expect(page.getByRole("alert").first()).toBeVisible();
    await page.locator("#prompt").fill("Boulangerie Le Bon Pain à Cotonou, pains et viennoiseries.");
    await page.getByRole("button", { name: "Générer mon site" }).first().click();
    await expect(page).toHaveURL(/\/inscription\?suite=/);
    expect(decodeURIComponent(decodeURIComponent(page.url()))).toContain("Boulangerie Le Bon Pain");
  });
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  test("captures mobiles de la page d'accueil", async ({ page }) => {
    await captures(page, "mobile", 50);
  });
});
