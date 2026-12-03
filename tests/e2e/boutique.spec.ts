import { expect, test } from "@playwright/test";

// Boutique : produit créé dans l'espace client → page produit sur le site
// publié → commande d'un visiteur (paiement à la livraison) → traitement.

test("de la fiche produit à la commande traitée", async ({ page, request, browser }) => {
  const id = Date.now().toString(36);
  const email = `shop-${id}@exemple.test`;
  const subdomain = `shop-${id}`;

  await page.goto("/inscription");
  await page.getByLabel("Votre nom").fill("Isa Test");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill("un-mot-de-passe-solide");
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page).toHaveURL(/\/app\/nouveau/);
  const mailbox = await (await request.get(`/api/dev/mailbox?to=${encodeURIComponent(email)}`)).json();
  const link = String(mailbox.messages.at(-1).text).match(/https?:\/\/\S+verifier\?jeton=\S+/)?.[0];
  await page.goto(link!);

  await page.goto("/app/nouveau");
  await page.getByLabel("Décrivez votre activité").fill("Boutique en ligne de sacs à main et bijoux à Abidjan, livraison à domicile.");
  await page.getByRole("button", { name: /Générer mon site/ }).click();
  await page.getByRole("button", { name: "Ouvrir dans l'atelier" }).click({ timeout: 60_000 });
  await expect(page).toHaveURL(/\/app\/atelier\//);
  const projectId = page.url().split("/app/atelier/")[1].split(/[/?#]/)[0];

  // Produit
  await page.goto(`/app/boutique/${projectId}/produits/nouveau`);
  await page.getByLabel("Nom du produit").fill("Sac cabas cuir");
  await page.getByLabel("Prix de vente").fill("15000");
  await page.getByLabel("Stock").fill("3");
  await page.getByRole("button", { name: "Créer le produit" }).click();
  await expect(page.getByText("Produit créé")).toBeVisible({ timeout: 15_000 });

  // Livraison à prix unique
  await page.goto(`/app/boutique/${projectId}/reglages`);
  await page.getByLabel("Frais de livraison").selectOption("flat");
  await page.getByLabel("Prix de la livraison").fill("1000");
  await page.getByRole("button", { name: "Enregistrer les réglages" }).click();
  await expect(page.getByText("Réglages enregistrés")).toBeVisible();

  // Publication
  await page.goto(`/app/atelier/${projectId}`);
  await page.getByRole("tab", { name: "Publier" }).click();
  await page.locator("#subdomain").fill(subdomain);
  await page.getByRole("tabpanel").getByRole("button", { name: "Publier", exact: true }).click();
  await expect(page.getByRole("tabpanel").getByText("En ligne").first()).toBeVisible({ timeout: 15_000 });

  // Visiteur : page boutique → page produit → commande
  const visitor = await browser.newContext();
  const shop = await visitor.newPage();
  await shop.goto(`/s/${subdomain}/boutique`);
  await shop.getByRole("link", { name: "Sac cabas cuir" }).first().click();
  await expect(shop.getByRole("heading", { level: 1 })).toHaveText("Sac cabas cuir");
  await shop.getByLabel("Nom complet *").fill("Awa Koné");
  await shop.getByLabel("Téléphone *").fill("07 08 09 10 11");
  await shop.getByLabel("Ville / commune *").fill("Cocody");
  await shop.getByRole("button", { name: /Valider ma commande/ }).click();
  await expect(shop.getByText("Commande n° 1 enregistrée")).toBeVisible({ timeout: 15_000 });
  await expect(shop.getByText(/16\s000/)).toBeVisible();
  await visitor.close();

  // Traitement par la boutique
  await page.goto(`/app/boutique/${projectId}/commandes`);
  await page.getByRole("button", { name: /n° 1/ }).click();
  await page.getByRole("button", { name: "Injoignable" }).click();
  await expect(page.getByText("Injoignable ×1")).toBeVisible();
  await page.getByRole("button", { name: "Confirmer", exact: true }).click();
  await expect(page.getByRole("button", { name: "Marquer expédiée" })).toBeVisible();

  // Livreur, feuille de route
  await page.goto(`/app/boutique/${projectId}/livraisons`);
  await page.getByLabel("Nom du livreur").fill("Yao");
  await page.getByRole("button", { name: "Ajouter le livreur" }).click();
  await expect(page.getByRole("cell", { name: /Yao/ })).toBeVisible();
  await page.goto(`/app/impression/${projectId}?type=feuille&statut=confirmed`);
  await expect(page.getByRole("heading", { name: /Feuille de route/ })).toBeVisible();
  await expect(page.getByText("Awa Koné")).toBeVisible();

  // Stock décrémenté, export CSV disponible
  const products = await (await page.request.get(`/api/boutique/${projectId}/products`)).json();
  expect(products.products[0].stock).toBe(2);
  const csv = await page.request.get(`/api/boutique/${projectId}/orders/export`);
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect(await csv.text()).toContain("Awa Koné");
});
