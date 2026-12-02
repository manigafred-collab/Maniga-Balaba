import { expect, test } from "@playwright/test";

// Parcours complet d'un client : inscription → confirmation de l'e-mail →
// génération → modification dans l'atelier → publication → visite du site.
// L'IA est simulée (aucune clé) : on teste la plateforme, pas le modèle.

test("de l'inscription au site publié", async ({ page, request }) => {
  const id = Date.now().toString(36);
  const email = `e2e-${id}@exemple.test`;
  const subdomain = `e2e-${id}`;

  await page.goto("/inscription");
  await page.getByLabel("Votre nom").fill("Awa Test");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill("un-mot-de-passe-solide");
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page).toHaveURL(/\/app\/nouveau/);

  // Confirmation via la boîte e-mail de développement (désactivée en production réelle).
  const mailbox = await (await request.get(`/api/dev/mailbox?to=${encodeURIComponent(email)}`)).json();
  const link = String(mailbox.messages.at(-1).text).match(/https?:\/\/\S+verifier\?jeton=\S+/)?.[0];
  expect(link).toBeTruthy();
  await page.goto(link!);
  await expect(page.getByText(/confirmée/i)).toBeVisible();

  // Génération Express
  await page.goto("/app/nouveau");
  await page.getByLabel("Décrivez votre activité").fill("Restaurant de poisson braisé à Dakar, ouvert le soir, réservation par téléphone.");
  const started = Date.now();
  await page.getByRole("button", { name: /Générer mon site/ }).click();
  await expect(page.getByRole("button", { name: "Ouvrir dans l'atelier" })).toBeVisible({ timeout: 60_000 });
  test.info().annotations.push({ type: "durée génération (IA simulée)", description: `${Date.now() - started} ms` });
  await page.getByRole("button", { name: "Ouvrir dans l'atelier" }).click();
  await expect(page).toHaveURL(/\/app\/atelier\//);

  // Modification d'un texte en cliquant dans l'aperçu
  const title = page.locator('.studio-canvas [data-edit$=":title"]').first();
  await title.click();
  const field = page.locator('[data-field-path="title"]').first();
  await expect(field).toBeVisible();
  await field.fill("Le meilleur poisson braisé du quartier");
  await expect(page.getByRole("status").filter({ hasText: "Enregistré" })).toBeVisible({ timeout: 15_000 });

  // Annuler / rétablir
  await page.getByRole("button", { name: /Annuler \(Ctrl\+Z\)/ }).click();
  await expect(page.locator(".studio-canvas")).not.toContainText("Le meilleur poisson braisé du quartier");
  await page.getByRole("button", { name: /Rétablir/ }).click();
  await expect(page.locator(".studio-canvas")).toContainText("Le meilleur poisson braisé du quartier");
  await expect(page.getByRole("status").filter({ hasText: "Enregistré" })).toBeVisible({ timeout: 15_000 });

  // Publication
  await page.getByRole("tab", { name: "Publier" }).click();
  await page.locator("#subdomain").fill(subdomain);
  await page.getByRole("tabpanel").getByRole("button", { name: "Publier", exact: true }).click();
  await expect(page.getByRole("tabpanel").getByText("En ligne").first()).toBeVisible({ timeout: 15_000 });

  // Le site publié est visible du public, sans session.
  const visitor = await page.context().browser()!.newContext();
  const site = await visitor.newPage();
  await site.goto(`/s/${subdomain}`);
  await expect(site.getByRole("heading", { level: 1 })).toHaveText("Le meilleur poisson braisé du quartier");
  const robots = await (await visitor.request.get(`/s/${subdomain}/robots.txt`)).text();
  expect(robots).toContain("sitemap.xml");
  await visitor.close();
});

test("un client ne peut pas lire le projet d'un autre", async ({ browser }) => {
  const make = async (label: string) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto("/inscription");
    await page.getByLabel("Votre nom").fill(label);
    await page.getByLabel("Adresse e-mail").fill(`${label}-${Date.now().toString(36)}@exemple.test`);
    await page.getByLabel("Mot de passe").fill("un-mot-de-passe-solide");
    await page.getByRole("button", { name: "Créer mon compte" }).click();
    await expect(page).toHaveURL(/\/app\/nouveau/);
    return { context, page };
  };
  const owner = await make("proprietaire");
  await owner.page.getByLabel("Décrivez votre activité").fill("Cabinet d'avocats en droit des affaires à Abidjan");
  await owner.page.getByRole("button", { name: /Générer mon site/ }).click();
  await owner.page.getByRole("button", { name: "Ouvrir dans l'atelier" }).click({ timeout: 60_000 });
  await expect(owner.page).toHaveURL(/\/app\/atelier\//);
  const projectId = owner.page.url().split("/app/atelier/")[1].split(/[/?#]/)[0];

  const intruder = await make("intrus");
  const response = await intruder.page.request.get(`/api/projects/${projectId}`);
  expect(response.status()).toBe(404);
  const patch = await intruder.page.request.patch(`/api/projects/${projectId}`, { data: { config: {} }, headers: { origin: "http://localhost:3000" } });
  expect([400, 404]).toContain(patch.status());
  await intruder.page.goto(`/app/atelier/${projectId}`);
  await expect(intruder.page.getByText(/introuvable/i).first()).toBeVisible();

  await owner.context.close();
  await intruder.context.close();
});
