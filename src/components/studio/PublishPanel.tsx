"use client";

import { CheckCircle2, Clock, ExternalLink, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Alert, Badge, Button, Input } from "@/components/ui";
import type { SiteConfig } from "@/site/schema";
import { api, errorMessage } from "./api";
import { ConfirmButton, PanelSection } from "./controls";
import type { PublicationInfo, StudioLimits } from "./types";

interface VersionRow {
  id: string;
  number: number;
  label: string;
  source: "generation" | "manual" | "ai_edit" | "restore" | "publish";
  createdAt: string;
}

interface DomainRow {
  id: string;
  hostname: string;
  status: "pending" | "verified" | "failed";
  lastCheckedAt: string | null;
  record: { name: string; type: string; value: string };
}

const SOURCE_LABELS: Record<VersionRow["source"], string> = {
  generation: "Génération",
  manual: "Enregistrée",
  ai_edit: "Assistant",
  restore: "Restauration",
  publish: "Publiée",
};

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" });

export function PublishPanel({
  projectId,
  projectName,
  readOnly,
  limits,
  emailVerified,
  rootDomain,
  localSites,
  appHost,
  siteUrl,
  publication,
  onPublication,
  saveNow,
  onRestored,
  notify,
}: {
  projectId: string;
  projectName: string;
  readOnly: boolean;
  limits: StudioLimits;
  emailVerified: boolean;
  rootDomain: string;
  /** Sans domaine propre : les sites sont servis sous <application>/s/<adresse>. */
  localSites: boolean;
  appHost: string;
  siteUrl: (subdomain: string) => string;
  publication: PublicationInfo | null;
  onPublication: (publication: PublicationInfo | null) => void;
  saveNow: () => Promise<boolean>;
  onRestored: (config: SiteConfig, updatedAt: string) => void;
  notify: (message: string, tone?: "info" | "danger" | "success") => void;
}) {
  const [subdomain, setSubdomain] = useState(publication?.subdomain ?? suggestSubdomain(projectName, projectId));
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [versions, setVersions] = useState<{ versions: VersionRow[]; keptByPlan: number; total: number } | null>(null);
  const [label, setLabel] = useState("");
  const [domains, setDomains] = useState<DomainRow[] | null>(null);
  const [hostname, setHostname] = useState("");

  const loadVersions = useCallback(async () => {
    try {
      setVersions(await api(`/api/projects/${projectId}/versions`));
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [projectId]);

  const loadDomains = useCallback(async () => {
    try {
      const { domains } = await api<{ domains: DomainRow[] }>(`/api/projects/${projectId}/domains`);
      setDomains(domains);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [projectId]);

  useEffect(() => {
    void loadVersions();
    void loadDomains();
  }, [loadVersions, loadDomains]);

  async function step<T>(key: string, fn: () => Promise<T>): Promise<T | undefined> {
    setBusy(key);
    setError(null);
    try {
      return await fn();
    } catch (e) {
      setError(errorMessage(e));
      return undefined;
    } finally {
      setBusy(null);
    }
  }

  const live = publication?.status === "live";

  async function doPublish() {
    await step("publish", async () => {
      if (!(await saveNow())) throw new Error("Le brouillon n'a pas pu être enregistré : la publication est annulée.");
      const { publication: p } = await api<{ publication: PublicationInfo }>(`/api/projects/${projectId}/publish`, { body: { subdomain } });
      onPublication(p);
      notify(live ? "Site mis à jour en ligne." : "Site publié.", "success");
      await loadVersions();
    });
  }

  return (
    <div>
      {error && (
        <div className="px-4 pt-4">
          <Alert tone="danger">{error}</Alert>
        </div>
      )}

      <PanelSection title="Mise en ligne">
        <div className="flex items-center gap-2 text-sm">
          {live ? <Badge tone="success">En ligne</Badge> : publication?.status === "failed" ? <Badge tone="danger">Échec</Badge> : <Badge>Non publié</Badge>}
          {publication && <span className="text-xs text-muted">mis à jour le {dateFormat.format(new Date(publication.updatedAt))}</span>}
        </div>
        {live && publication && (
          <a href={siteUrl(publication.subdomain)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 break-all text-sm font-semibold text-indigo underline underline-offset-4">
            {localSites ? `${appHost}/s/${publication.subdomain}` : siteUrl(publication.subdomain).replace(/^https?:\/\//, "")}
            <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
          </a>
        )}
        {!emailVerified && <Alert tone="info">Confirmez votre adresse e-mail pour pouvoir publier (lien envoyé à l&apos;inscription, renvoyable depuis Paramètres).</Alert>}
        <div className="flex flex-col gap-1">
          <label htmlFor="subdomain" className="text-[13px] font-semibold">
            Adresse sur la plateforme
          </label>
          <div className="flex items-center overflow-hidden rounded-xl border border-line focus-within:border-indigo">
            {localSites && <span className="max-w-[55%] shrink-0 truncate border-r border-line bg-paper px-2 font-mono text-xs leading-10 text-muted" title={`${appHost}/s/`}>{appHost}/s/</span>}
            <input
              id="subdomain"
              value={subdomain}
              disabled={readOnly || live}
              onChange={(e) => setSubdomain(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
              maxLength={40}
              className="h-10 min-w-0 flex-1 px-3 font-mono text-sm outline-none disabled:bg-paper"
            />
            {!localSites && <span className="shrink-0 border-l border-line bg-paper px-2 font-mono text-xs leading-10 text-muted">.{rootDomain}</span>}
          </div>
          {live && <p className="text-xs text-muted">Pour changer d&apos;adresse, dépubliez d&apos;abord le site.</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={readOnly || !emailVerified || busy !== null || subdomain.length < 3} onClick={doPublish}>
            {busy === "publish" && <Loader2 className="animate-spin" aria-hidden="true" />}
            {live ? "Mettre à jour le site en ligne" : "Publier"}
          </Button>
          {live && (
            <ConfirmButton
              confirmLabel="Confirmer la dépublication"
              disabled={readOnly || busy !== null}
              onConfirm={() =>
                step("unpublish", async () => {
                  await api(`/api/projects/${projectId}/publish`, { method: "DELETE" });
                  onPublication(publication ? { ...publication, status: "unpublished" } : null);
                  notify("Site retiré de la ligne. Il peut être republié à tout moment.", "info");
                })
              }
            >
              Dépublier
            </ConfirmButton>
          )}
        </div>
        <p className="text-xs text-muted">Publier fige une copie de votre brouillon : vos modifications suivantes n&apos;apparaissent en ligne qu&apos;à la prochaine mise à jour.</p>
      </PanelSection>

      <PanelSection title="Versions" actions={versions ? <span className="text-xs text-muted">{versions.total} au total</span> : null}>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void step("version", async () => {
              if (!(await saveNow())) throw new Error("Le brouillon n'a pas pu être enregistré.");
              await api(`/api/projects/${projectId}/versions`, { body: { label } });
              setLabel("");
              notify("Version enregistrée.", "success");
              await loadVersions();
            });
          }}
        >
          <Input aria-label="Nom de la version" placeholder="Nom (facultatif)" value={label} maxLength={80} disabled={readOnly} onChange={(e) => setLabel(e.target.value)} className="h-9 text-sm" />
          <Button type="submit" size="sm" variant="secondary" disabled={readOnly || busy !== null}>
            Enregistrer
          </Button>
        </form>
        {!versions ? (
          <p className="flex items-center gap-2 text-sm text-muted">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Chargement…
          </p>
        ) : versions.versions.length === 0 ? (
          <p className="text-sm text-muted">Aucune version enregistrée.</p>
        ) : (
          <ol className="flex flex-col gap-2">
            {versions.versions.map((v) => {
              const isLive = live && publication?.versionId === v.id;
              return (
                <li key={v.id} className="rounded-xl border border-line p-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold">
                        n°{v.number} · {v.label}
                      </p>
                      <p className="text-xs text-muted">
                        {SOURCE_LABELS[v.source]} · {dateFormat.format(new Date(v.createdAt))}
                      </p>
                    </div>
                    {isLive && <Badge tone="success">En ligne</Badge>}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    <a href={`/app/atelier/${projectId}/apercu?version=${v.id}`} target="_blank" rel="noopener" className="inline-flex h-9 items-center rounded-xl px-3 text-sm font-semibold hover:bg-ink/5">
                      Voir
                    </a>
                    <ConfirmButton
                      confirmLabel="Restaurer dans l'éditeur"
                      disabled={readOnly || busy !== null}
                      onConfirm={() =>
                        step(`restore-${v.id}`, async () => {
                          const res = await api<{ config: SiteConfig; updatedAt: string }>(`/api/projects/${projectId}/versions/${v.id}/restore`, { method: "POST" });
                          onRestored(res.config, res.updatedAt);
                          notify(`Version n°${v.number} restaurée. Le brouillon précédent a été enregistré comme version.`, "success");
                          await loadVersions();
                        })
                      }
                    >
                      <RefreshCw aria-hidden="true" />
                      Restaurer
                    </ConfirmButton>
                    {publication && !isLive && (
                      <ConfirmButton
                        confirmLabel="Remettre en ligne"
                        disabled={readOnly || busy !== null}
                        onConfirm={() =>
                          step(`rollback-${v.id}`, async () => {
                            await api(`/api/projects/${projectId}/rollback`, { body: { versionId: v.id } });
                            onPublication({ ...publication, versionId: v.id, status: "live", updatedAt: new Date().toISOString() });
                            notify(`La version n°${v.number} est maintenant en ligne.`, "success");
                          })
                        }
                      >
                        Mettre en ligne
                      </ConfirmButton>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        {versions && versions.total > versions.versions.length && (
          <p className="text-xs text-muted">
            Votre offre affiche les {versions.keptByPlan} versions les plus récentes ; les plus anciennes restent conservées en base.
          </p>
        )}
      </PanelSection>

      <PanelSection title="Domaine personnel">
        {limits.customDomains === 0 ? (
          <p className="text-sm text-muted">Les domaines personnels sont inclus à partir de l&apos;offre Starter.</p>
        ) : (
          <>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void step("domain", async () => {
                  await api(`/api/projects/${projectId}/domains`, { body: { hostname } });
                  setHostname("");
                  await loadDomains();
                });
              }}
            >
              <Input aria-label="Nom de domaine" placeholder="www.mon-activite.com" value={hostname} disabled={readOnly} onChange={(e) => setHostname(e.target.value)} className="h-9 text-sm" />
              <Button type="submit" size="sm" variant="secondary" disabled={readOnly || busy !== null || hostname.trim().length < 4}>
                Ajouter
              </Button>
            </form>
            <p className="text-xs text-muted">
              {domains?.length ?? 0} / {limits.customDomains} domaine(s) inclus dans votre offre.
            </p>
          </>
        )}
        {domains?.map((d) => (
          <div key={d.id} className="flex flex-col gap-2 rounded-xl border border-line p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-mono text-sm">{d.hostname}</span>
              {d.status === "verified" ? (
                <Badge tone="success">
                  <CheckCircle2 aria-hidden="true" className="size-3" /> Vérifié
                </Badge>
              ) : (
                <Badge tone="warning">
                  <Clock aria-hidden="true" className="size-3" /> En attente
                </Badge>
              )}
            </div>
            {d.status !== "verified" && (
              <div className="flex flex-col gap-1.5 text-xs">
                <p>Chez votre fournisseur de domaine, ajoutez :</p>
                <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 rounded-lg bg-paper p-2 font-mono text-[11px]">
                  <dt className="text-muted">Type</dt>
                  <dd>TXT</dd>
                  <dt className="text-muted">Nom</dt>
                  <dd className="break-all">{d.record.name}</dd>
                  <dt className="text-muted">Valeur</dt>
                  <dd className="break-all">{d.record.value}</dd>
                </dl>
                <p className="text-muted">Puis faites pointer le domaine vers l&apos;hébergement de la plateforme (enregistrement CNAME ou A indiqué par l&apos;hébergeur). La propagation DNS peut prendre jusqu&apos;à 48 h.</p>
                {d.lastCheckedAt && <p className="text-muted">Dernière vérification : {dateFormat.format(new Date(d.lastCheckedAt))}</p>}
              </div>
            )}
            {d.status === "verified" && (
              <p className="text-xs text-muted">Le certificat HTTPS est délivré par l&apos;hébergeur une fois le domaine rattaché au déploiement (voir la documentation technique).</p>
            )}
            <div className="flex flex-wrap gap-1">
              {d.status !== "verified" && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={readOnly || busy !== null}
                  onClick={() =>
                    step(`verify-${d.id}`, async () => {
                      const { domain } = await api<{ domain: DomainRow }>(`/api/projects/${projectId}/domains/${d.id}`, { method: "POST" });
                      notify(domain.status === "verified" ? "Domaine vérifié." : "Enregistrement TXT introuvable pour l'instant. Réessayez plus tard.", domain.status === "verified" ? "success" : "info");
                      await loadDomains();
                    })
                  }
                >
                  {busy === `verify-${d.id}` && <Loader2 className="animate-spin" aria-hidden="true" />}
                  Vérifier
                </Button>
              )}
              <ConfirmButton
                confirmLabel="Confirmer le retrait"
                disabled={readOnly || busy !== null}
                className="text-danger"
                onConfirm={() =>
                  step(`remove-${d.id}`, async () => {
                    await api(`/api/projects/${projectId}/domains/${d.id}`, { method: "DELETE" });
                    await loadDomains();
                  })
                }
              >
                <Trash2 aria-hidden="true" />
                Retirer
              </ConfirmButton>
            </div>
          </div>
        ))}
      </PanelSection>
    </div>
  );
}

function suggestSubdomain(name: string, projectId: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return slug.length >= 3 ? slug : `${slug || "site"}-${projectId.replace(/[^a-z0-9]/g, "").slice(0, 6)}`;
}
