import { formatMoney } from "@/commerce/money";
import { ORDER_STATUS_LABELS } from "@/commerce/status";
import type { Order } from "@/server/db/types";

// Google Sheets, sans compte de service : la boutique colle l'adresse d'un
// script Google Apps Script (fourni dans le guide) qui ajoute une ligne par
// commande. Seule l'adresse script.google.com/macros/s/…/exec est acceptée
// (vérifiée par le schéma des réglages) : aucune autre destination possible.

const ALLOWED = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;

export function sheetRow(order: Order, siteName: string) {
  return {
    site: siteName,
    numero: order.number,
    date: order.createdAt.toISOString(),
    statut: ORDER_STATUS_LABELS[order.status],
    client: order.customer.name,
    telephone: order.customer.phone,
    ville: order.customer.city,
    adresse: order.customer.address,
    email: order.customer.email,
    note: order.customer.note,
    produits: order.items.map((i) => `${i.quantity} × ${i.name}${Object.keys(i.options).length ? ` (${Object.values(i.options).join(", ")})` : ""}`).join(" ; "),
    sous_total: formatMoney(order.subtotal, order.currency),
    livraison: formatMoney(order.shipping, order.currency),
    reduction: formatMoney(order.discount, order.currency),
    total: formatMoney(order.total, order.currency),
    code_promo: order.discountCode ?? "",
    autres: Object.entries(order.customer.extra)
      .map(([k, v]) => `${k} : ${v}`)
      .join(" ; "),
  };
}

export async function postToSheet(url: string, payload: Record<string, unknown>): Promise<boolean> {
  if (!ALLOWED.test(url)) return false;
  try {
    // Apps Script répond par une redirection une fois la ligne écrite : on ne la suit pas.
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
    });
    const ok = response.ok || (response.status >= 300 && response.status < 400);
    if (!ok) console.error("[sheets] refus", response.status);
    return ok;
  } catch (error) {
    console.error("[sheets] envoi impossible", error instanceof Error ? error.message : error);
    return false;
  }
}

/** Script à copier dans Google Sheets (Extensions → Apps Script), affiché dans l'interface. */
export const APPS_SCRIPT = `// Colle ce script dans ta feuille : Extensions → Apps Script.
// Puis : Déployer → Nouveau déploiement → Application Web
//   Exécuter en tant que : moi · Accès : Tout le monde
// Copie l'adresse « …/exec » dans les réglages de la boutique.
const COLONNES = ["numero", "date", "statut", "client", "telephone", "ville", "adresse", "email", "note", "produits", "sous_total", "livraison", "reduction", "total", "code_promo", "autres", "site"];

function doPost(e) {
  const data = JSON.parse(e.postData.contents);
  const feuille = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  if (feuille.getLastRow() === 0) feuille.appendRow(COLONNES);
  if (data.type === "statut") {
    const numeros = feuille.getRange(1, 1, feuille.getLastRow(), 1).getValues();
    for (let i = 1; i < numeros.length; i++) {
      if (String(numeros[i][0]) === String(data.numero) && String(feuille.getRange(i + 1, 17).getValue()) === String(data.site)) {
        feuille.getRange(i + 1, 3).setValue(data.statut);
      }
    }
  } else if (data.type === "commande") {
    feuille.appendRow(COLONNES.map((c) => data.commande[c] ?? ""));
  }
  return ContentService.createTextOutput("ok");
}`;
