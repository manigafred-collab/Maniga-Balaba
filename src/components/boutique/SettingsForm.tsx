"use client";

import { ArrowDown, ArrowUp, ClipboardCopy, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { COUNTRIES, type CountryCode } from "@/commerce/money";
import { BUILTIN_FIELDS, type OrderField, type StoreSettings } from "@/commerce/settings";
import { api, errorMessage } from "@/components/studio/api";
import { Alert, Button, Field, Input, Select, Textarea } from "@/components/ui";
import { CURRENCY_OPTIONS, MoneyInput, SaveButton, Section } from "./common";

export type SettingsPart = "general" | "shipping" | "form" | "pixels" | "integrations" | "notifications" | "timer" | "protection";

const TIMEZONES = [...new Set(Object.values(COUNTRIES).map((c) => c.timezone))].sort();

/** Réglages de la boutique, par parties ; l'enregistrement envoie l'ensemble des réglages. */
export function SettingsForm({
  projectId,
  initial,
  parts,
  readOnly,
  hasMetaCapiToken,
  isOwner,
  appsScript,
  ownerEmail,
}: {
  projectId: string;
  initial: StoreSettings;
  parts: SettingsPart[];
  readOnly: boolean;
  hasMetaCapiToken?: boolean;
  isOwner?: boolean;
  appsScript?: string;
  ownerEmail?: string;
}) {
  const router = useRouter();
  const [s, setS] = useState<StoreSettings>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const set = (patch: Partial<StoreSettings>) => {
    setSaved(false);
    setS((prev) => ({ ...prev, ...patch }));
  };
  const show = (part: SettingsPart) => parts.includes(part);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { settings } = await api<{ settings: StoreSettings }>(`/api/boutique/${projectId}/settings`, { method: "PUT", body: { settings: s } });
      setS(settings);
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const fields = s.orderForm.fields;
  const setFields = (next: OrderField[]) => set({ orderForm: { ...s.orderForm, fields: next } });
  const updateField = (i: number, patch: Partial<OrderField>) => setFields(fields.map((f, j) => (j === i ? { ...f, ...patch } : f)));

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={submit} className="flex flex-col gap-5">
        <fieldset disabled={readOnly} className="flex flex-col gap-5">
          {show("general") && (
            <Section title="Général" description="Pays, monnaie et fuseau horaire de la boutique. Changer de monnaie ne convertit pas les prix existants.">
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Pays" htmlFor="st-country">
                  <Select
                    id="st-country"
                    value={s.country}
                    onChange={(e) => {
                      const c = COUNTRIES[e.target.value as CountryCode];
                      set({ country: e.target.value as CountryCode, currency: c.currency, timezone: c.timezone });
                    }}
                  >
                    {Object.entries(COUNTRIES).map(([code, c]) => (
                      <option key={code} value={code}>
                        {c.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Monnaie" htmlFor="st-currency">
                  <Select id="st-currency" value={s.currency} onChange={(e) => set({ currency: e.target.value as StoreSettings["currency"] })}>
                    {CURRENCY_OPTIONS.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Fuseau horaire" htmlFor="st-tz">
                  <Select id="st-tz" value={s.timezone} onChange={(e) => set({ timezone: e.target.value })}>
                    {[...new Set([s.timezone, ...TIMEZONES])].map((tz) => (
                      <option key={tz}>{tz}</option>
                    ))}
                  </Select>
                </Field>
              </div>
            </Section>
          )}

          {show("shipping") && (
            <Section title="Livraison" description="Les frais s'ajoutent au total de la commande et sont affichés au client avant validation.">
              <Field label="Frais de livraison" htmlFor="st-ship-mode">
                <Select id="st-ship-mode" value={s.shipping.mode} onChange={(e) => set({ shipping: { ...s.shipping, mode: e.target.value as StoreSettings["shipping"]["mode"] } })}>
                  <option value="free">Livraison offerte</option>
                  <option value="flat">Prix unique</option>
                  <option value="zones">Prix selon la ville ou la zone</option>
                </Select>
              </Field>
              {s.shipping.mode === "flat" && (
                <Field label="Prix de la livraison" htmlFor="st-ship-flat">
                  <MoneyInput id="st-ship-flat" value={s.shipping.flatFee} currency={s.currency} onChange={(v) => set({ shipping: { ...s.shipping, flatFee: v ?? 0 } })} />
                </Field>
              )}
              {s.shipping.mode === "zones" && (
                <div className="flex flex-col gap-2">
                  <p className="text-sm text-muted">Le client choisit sa zone dans une liste ; seules ces zones sont livrées.</p>
                  {s.shipping.zones.map((z, i) => (
                    <div key={i} className="flex flex-wrap items-end gap-2">
                      <Field label="Ville ou zone" htmlFor={`zone-${i}`}>
                        <Input id={`zone-${i}`} value={z.name} maxLength={60} onChange={(e) => set({ shipping: { ...s.shipping, zones: s.shipping.zones.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) } })} />
                      </Field>
                      <Field label="Prix" htmlFor={`zone-fee-${i}`}>
                        <MoneyInput id={`zone-fee-${i}`} value={z.fee} currency={s.currency} onChange={(v) => set({ shipping: { ...s.shipping, zones: s.shipping.zones.map((x, j) => (j === i ? { ...x, fee: v ?? 0 } : x)) } })} />
                      </Field>
                      <Button type="button" variant="ghost" size="icon" className="mb-1 text-danger" aria-label={`Retirer ${z.name || "la zone"}`} onClick={() => set({ shipping: { ...s.shipping, zones: s.shipping.zones.filter((_, j) => j !== i) } })}>
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  ))}
                  <Button type="button" variant="secondary" size="sm" className="self-start" onClick={() => set({ shipping: { ...s.shipping, zones: [...s.shipping.zones, { name: "", fee: 0 }] } })}>
                    <Plus aria-hidden="true" /> Ajouter une zone
                  </Button>
                </div>
              )}
              {s.shipping.mode !== "free" && (
                <Field label="Livraison offerte à partir de (facultatif)" htmlFor="st-ship-free" hint="Montant après réduction. Vide : jamais offerte.">
                  <MoneyInput id="st-ship-free" value={s.shipping.freeAbove} currency={s.currency} allowEmpty onChange={(v) => set({ shipping: { ...s.shipping, freeAbove: v } })} />
                </Field>
              )}
              <Field label="Message de livraison (facultatif)" htmlFor="st-ship-note" hint="Affiché près du formulaire : délais, jours de livraison…">
                <Input id="st-ship-note" value={s.shipping.note} maxLength={300} onChange={(e) => set({ shipping: { ...s.shipping, note: e.target.value } })} placeholder="Livraison en 24 à 48 h à Abidjan" />
              </Field>
            </Section>
          )}

          {show("form") && (
            <Section title="Formulaire de commande" description="Ce que le client remplit sur la page d'un produit. Le nom et le téléphone sont toujours demandés.">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Titre" htmlFor="st-f-title">
                  <Input id="st-f-title" value={s.orderForm.title} maxLength={80} onChange={(e) => set({ orderForm: { ...s.orderForm, title: e.target.value } })} />
                </Field>
                <Field label="Texte du bouton" htmlFor="st-f-submit">
                  <Input id="st-f-submit" value={s.orderForm.submitLabel} maxLength={40} required onChange={(e) => set({ orderForm: { ...s.orderForm, submitLabel: e.target.value } })} />
                </Field>
              </div>
              <Field label="Sous-titre" htmlFor="st-f-sub">
                <Input id="st-f-sub" value={s.orderForm.subtitle} maxLength={200} onChange={(e) => set({ orderForm: { ...s.orderForm, subtitle: e.target.value } })} />
              </Field>
              <Field label="Message après la commande" htmlFor="st-f-success">
                <Textarea id="st-f-success" rows={2} value={s.orderForm.successMessage} maxLength={300} onChange={(e) => set({ orderForm: { ...s.orderForm, successMessage: e.target.value } })} />
              </Field>
              <div className="flex flex-col gap-2">
                <p className="text-sm font-semibold">Champs</p>
                {fields.map((f, i) => {
                  const builtin = (BUILTIN_FIELDS as readonly string[]).includes(f.id);
                  const locked = f.id === "name" || f.id === "phone";
                  return (
                    <div key={f.id} className="grid gap-2 rounded-xl border border-line p-3 sm:grid-cols-[1fr_1fr_auto]">
                      <Field label={builtin ? `Libellé (${f.id === "city" ? "ville" : f.id === "address" ? "adresse" : f.id === "note" ? "précisions" : f.id === "email" ? "e-mail" : f.id === "phone" ? "téléphone" : "nom"})` : "Libellé"} htmlFor={`fld-${f.id}`}>
                        <Input id={`fld-${f.id}`} value={f.label} maxLength={60} onChange={(e) => updateField(i, { label: e.target.value })} />
                      </Field>
                      <Field label="Texte d'aide dans le champ" htmlFor={`fld-ph-${f.id}`}>
                        <Input id={`fld-ph-${f.id}`} value={f.placeholder} maxLength={80} onChange={(e) => updateField(i, { placeholder: e.target.value })} />
                      </Field>
                      <div className="flex items-end gap-1">
                        <Button type="button" variant="ghost" size="icon" aria-label="Monter" disabled={i === 0} onClick={() => setFields(fields.map((x, j) => (j === i - 1 ? fields[i] : j === i ? fields[i - 1] : x)))}>
                          <ArrowUp aria-hidden="true" />
                        </Button>
                        <Button type="button" variant="ghost" size="icon" aria-label="Descendre" disabled={i === fields.length - 1} onClick={() => setFields(fields.map((x, j) => (j === i + 1 ? fields[i] : j === i ? fields[i + 1] : x)))}>
                          <ArrowDown aria-hidden="true" />
                        </Button>
                        {!builtin && (
                          <Button type="button" variant="ghost" size="icon" className="text-danger" aria-label="Retirer le champ" onClick={() => setFields(fields.filter((_, j) => j !== i))}>
                            <Trash2 aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                      {!builtin && f.type === "select" && (
                        <Field label="Choix proposés, séparés par des virgules" htmlFor={`fld-opt-${f.id}`}>
                          <Input id={`fld-opt-${f.id}`} defaultValue={f.options.join(", ")} onBlur={(e) => updateField(i, { options: [...new Set(e.target.value.split(",").map((v) => v.trim()).filter(Boolean))].slice(0, 30) })} />
                        </Field>
                      )}
                      <div className="flex flex-wrap gap-4 text-sm sm:col-span-3">
                        <label className="flex items-center gap-2">
                          <input type="checkbox" checked={f.enabled || locked} disabled={locked} onChange={(e) => updateField(i, { enabled: e.target.checked })} /> Affiché
                        </label>
                        <label className="flex items-center gap-2">
                          <input type="checkbox" checked={f.required || locked} disabled={locked} onChange={(e) => updateField(i, { required: e.target.checked })} /> Obligatoire
                        </label>
                      </div>
                    </div>
                  );
                })}
                {fields.length < 15 && (
                  <div className="flex flex-wrap gap-2">
                    {(["text", "select", "textarea"] as const).map((type) => (
                      <Button
                        key={type}
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setFields([...fields, { id: `champ_${Date.now().toString(36)}`, label: type === "select" ? "Choix" : "Nouveau champ", type, required: false, enabled: true, placeholder: "", options: type === "select" ? ["Option 1", "Option 2"] : [] }])}
                      >
                        <Plus aria-hidden="true" /> {type === "text" ? "Champ texte" : type === "select" ? "Liste de choix" : "Texte long"}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={s.orderForm.discountField} onChange={(e) => set({ orderForm: { ...s.orderForm, discountField: e.target.checked } })} />
                Afficher le champ « code promo »
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={s.orderForm.whatsappButton} onChange={(e) => set({ orderForm: { ...s.orderForm, whatsappButton: e.target.checked } })} />
                Proposer aussi « Commander sur WhatsApp » (si un numéro WhatsApp est renseigné dans le site)
              </label>
            </Section>
          )}

          {show("timer") && (
            <Section title="Compte à rebours" description="Affiché sur les pages produits jusqu'à une date réelle, puis il disparaît. Utilisez-le pour une vraie fin d'offre.">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={s.timer.enabled} onChange={(e) => set({ timer: { ...s.timer, enabled: e.target.checked } })} />
                Afficher le compte à rebours
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Texte" htmlFor="st-timer-title">
                  <Input id="st-timer-title" value={s.timer.title} maxLength={80} onChange={(e) => set({ timer: { ...s.timer, title: e.target.value } })} />
                </Field>
                <Field label="Fin de l'offre" htmlFor="st-timer-end" hint={`Heure de ${s.timezone}`}>
                  <Input
                    id="st-timer-end"
                    type="datetime-local"
                    value={s.timer.endsAt ? toLocalInput(s.timer.endsAt, s.timezone) : ""}
                    onChange={(e) => set({ timer: { ...s.timer, endsAt: e.target.value ? fromLocalInput(e.target.value, s.timezone) : null } })}
                  />
                </Field>
              </div>
            </Section>
          )}

          {show("pixels") && (
            <Section title="Pixels publicitaires" description="Mesurez les visites et les commandes venues de vos publicités. Les identifiants se trouvent dans le Gestionnaire d'événements Meta et dans TikTok Ads Manager.">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Identifiant du pixel Meta (Facebook, Instagram)" htmlFor="st-meta">
                  <Input id="st-meta" inputMode="numeric" value={s.pixels.metaPixelId} onChange={(e) => set({ pixels: { ...s.pixels, metaPixelId: e.target.value.trim() } })} placeholder="123456789012345" />
                </Field>
                <Field label="Identifiant du pixel TikTok" htmlFor="st-tiktok">
                  <Input id="st-tiktok" value={s.pixels.tiktokPixelId} onChange={(e) => set({ pixels: { ...s.pixels, tiktokPixelId: e.target.value.trim().toUpperCase() } })} placeholder="C1ABCDEF2GHIJ3KLMN" />
                </Field>
              </div>
              <Field label="Compter l'achat (événement « Purchase »)" htmlFor="st-purchase" hint="« À la confirmation » n'envoie que les commandes que vous avez confirmées : vos publicités apprennent sur de vrais clients. Ce mode nécessite le jeton de l'API Conversions ci-dessous.">
                <Select id="st-purchase" value={s.pixels.metaPurchaseOn} onChange={(e) => set({ pixels: { ...s.pixels, metaPurchaseOn: e.target.value as "order" | "confirmed" } })}>
                  <option value="order">Dès que la commande est passée</option>
                  <option value="confirmed">Quand je confirme la commande</option>
                </Select>
              </Field>
            </Section>
          )}

          {show("integrations") && (
            <Section title="Google Sheets" description="Chaque nouvelle commande ajoute une ligne dans votre feuille Google, et son statut s'y met à jour.">
              <Field label="Adresse du script (se termine par /exec)" htmlFor="st-sheets">
                <Input id="st-sheets" value={s.integrations.sheetsWebhookUrl} onChange={(e) => set({ integrations: { sheetsWebhookUrl: e.target.value.trim() } })} placeholder="https://script.google.com/macros/s/…/exec" />
              </Field>
              {appsScript && <AppsScriptHelp script={appsScript} />}
            </Section>
          )}

          {show("protection") && (
            <Section title="Protection contre les fausses commandes" description="Les commandes en ligne des numéros bloqués sont refusées. Bloquez un numéro depuis une commande (« Bloquer ce numéro ») ou ajoutez-le ici, un par ligne.">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={s.protection.flagDuplicates} onChange={(e) => set({ protection: { ...s.protection, flagDuplicates: e.target.checked } })} />
                Signaler les doublons (même numéro, même produit, moins de 24 h)
              </label>
              <Field label={`Numéros bloqués (${s.protection.blockedPhones.length})`} htmlFor="st-blocked" hint="Les 8 derniers chiffres suffisent ; l'indicatif est ignoré.">
                <Textarea
                  id="st-blocked"
                  rows={4}
                  defaultValue={s.protection.blockedPhones.join("\n")}
                  onBlur={(e) =>
                    set({
                      protection: {
                        ...s.protection,
                        blockedPhones: [...new Set(e.target.value.split(/[\n,;]+/).map((v) => v.replace(/\D/g, "").slice(-8)).filter((v) => v.length >= 6))].slice(0, 5000),
                      },
                    })
                  }
                />
              </Field>
            </Section>
          )}

          {show("notifications") && (
            <Section title="Notifications" description="Un e-mail à chaque nouvelle commande, avec les coordonnées du client et un lien pour la traiter.">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={s.notifications.newOrder} onChange={(e) => set({ notifications: { ...s.notifications, newOrder: e.target.checked } })} />
                M&apos;avertir par e-mail des nouvelles commandes
              </label>
              <Field label="Adresse de réception" htmlFor="st-notif" hint={ownerEmail ? `Vide : ${ownerEmail}` : undefined}>
                <Input id="st-notif" type="email" value={s.notifications.email} onChange={(e) => set({ notifications: { ...s.notifications, email: e.target.value } })} />
              </Field>
            </Section>
          )}
        </fieldset>
        {error && <Alert tone="danger">{error}</Alert>}
        {saved && <Alert tone="success">Réglages enregistrés. Ils s&apos;appliquent tout de suite au site publié.</Alert>}
        {!readOnly && (
          <div className="sticky bottom-0 border-t border-line bg-paper/95 py-3 backdrop-blur">
            <SaveButton busy={busy}>Enregistrer les réglages</SaveButton>
          </div>
        )}
      </form>
      {show("pixels") && <CapiToken projectId={projectId} has={Boolean(hasMetaCapiToken)} canEdit={Boolean(isOwner)} />}
    </div>
  );
}

function AppsScriptHelp({ script }: { script: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <details className="rounded-xl border border-line p-3 text-sm">
      <summary className="cursor-pointer font-semibold">Comment obtenir cette adresse (5 minutes)</summary>
      <ol className="mt-2 flex list-decimal flex-col gap-1 pl-5">
        <li>Créez une feuille sur sheets.google.com.</li>
        <li>Menu Extensions → Apps Script. Effacez le contenu et collez le script ci-dessous.</li>
        <li>Déployer → Nouveau déploiement → type « Application Web ». Exécuter en tant que : moi. Accès : tout le monde.</li>
        <li>Autorisez l&apos;accès demandé par Google, puis copiez l&apos;adresse « …/exec » dans le champ ci-dessus.</li>
      </ol>
      <div className="mt-3 flex items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => {
            void navigator.clipboard.writeText(script).then(() => setCopied(true));
          }}
        >
          <ClipboardCopy aria-hidden="true" /> {copied ? "Script copié" : "Copier le script"}
        </Button>
      </div>
      <pre className="mt-2 max-h-56 overflow-auto rounded-lg bg-ink p-3 text-xs text-white">{script}</pre>
    </details>
  );
}

function CapiToken({ projectId, has, canEdit }: { projectId: string; has: boolean; canEdit: boolean }) {
  const [present, setPresent] = useState(has);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function save(value: string | null) {
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ hasMetaCapiToken: boolean }>(`/api/boutique/${projectId}/capi-token`, { method: "PUT", body: { token: value } });
      setPresent(res.hasMetaCapiToken);
      setToken("");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Section
      title="API Conversions Meta (recommandé)"
      description="Envoie aussi l'achat depuis notre serveur : les commandes restent mesurées même quand le navigateur bloque le pixel. Le jeton se crée dans le Gestionnaire d'événements → votre pixel → Paramètres → « Générer un jeton d'accès ». Il est chiffré et n'est plus jamais affiché."
    >
      <p className="text-sm">{present ? "✓ Un jeton est enregistré." : "Aucun jeton enregistré."}</p>
      {canEdit ? (
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-64 flex-1">
            <Field label={present ? "Remplacer le jeton" : "Jeton d'accès"} htmlFor="capi-token">
              <Input id="capi-token" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} />
            </Field>
          </div>
          <Button type="button" disabled={busy || token.trim().length < 20} onClick={() => void save(token)}>
            Enregistrer le jeton
          </Button>
          {present && (
            <Button type="button" variant="ghost" className="text-danger" disabled={busy} onClick={() => void save(null)}>
              Retirer
            </Button>
          )}
        </div>
      ) : (
        <p className="text-sm text-muted">Seul le propriétaire de l&apos;espace peut gérer ce jeton.</p>
      )}
      {error && <Alert tone="danger">{error}</Alert>}
    </Section>
  );
}

/** ISO → valeur d'un champ datetime-local dans le fuseau de la boutique. */
function toLocalInput(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** Valeur datetime-local saisie dans le fuseau de la boutique → ISO (UTC). */
function fromLocalInput(local: string, timeZone: string): string {
  const guess = new Date(`${local}:00Z`);
  const shown = new Date(`${toLocalInput(guess.toISOString(), timeZone)}:00Z`);
  return new Date(guess.getTime() - (shown.getTime() - guess.getTime())).toISOString();
}
