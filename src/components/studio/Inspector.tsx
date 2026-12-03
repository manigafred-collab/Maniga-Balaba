"use client";

import { ArrowDown, ArrowLeft, ArrowUp, Copy, Eye, EyeOff, FileText, Globe2, LayoutList, Palette as PaletteIcon, Plus, Search, Store, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Alert, Button, Input } from "@/components/ui";
import { SECTION_LABELS } from "@/editor/defaults";
import type { EditOp } from "@/editor/operations";
import { cn } from "@/lib/cn";
import { paletteFrom } from "@/site/color";
import { FONT_IDS, ICON_NAMES, SECTION_TYPES, type FontId, type SectionType } from "@/site/constants";
import { FONTS } from "@/site/fonts";
import type { Image, Palette, Section } from "@/site/schema";
import { ColorField, ConfirmButton, ImageField, PanelSection, SelectField, TextField, Toggle } from "./controls";
import { fieldsOf, getPath, VARIANTS, type FieldDef } from "./fields";
import type { EditorApi } from "./types";

export type InspectorTab = "section" | "pages" | "style" | "infos" | "seo" | "publish";

const TABS: { id: InspectorTab; label: string; icon: typeof LayoutList }[] = [
  { id: "section", label: "Contenu", icon: LayoutList },
  { id: "pages", label: "Pages", icon: FileText },
  { id: "style", label: "Style", icon: PaletteIcon },
  { id: "infos", label: "Infos", icon: Store },
  { id: "seo", label: "SEO", icon: Search },
  { id: "publish", label: "Publier", icon: Globe2 },
];

export function Inspector({ editor, tab, onTab, publishPanel, locked }: { editor: EditorApi; tab: InspectorTab; onTab: (tab: InspectorTab) => void; publishPanel: ReactNode; locked: boolean }) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div role="tablist" aria-label="Réglages" className="grid shrink-0 grid-cols-6 border-b border-line bg-white">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            onClick={() => onTab(id)}
            className={cn(
              "flex flex-col items-center gap-1 border-b-2 px-1 py-2.5 text-[11px] font-semibold transition-colors",
              tab === id ? "border-indigo text-indigo" : "border-transparent text-muted hover:text-ink",
            )}
          >
            <Icon aria-hidden="true" className="size-4" />
            {label}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="relative min-h-0 flex-1 overflow-y-auto bg-white">
        {locked && tab !== "publish" && (
          <div className="sticky top-0 z-10 border-b border-saffron/40 bg-saffron-soft px-4 py-2.5 text-[13px] text-[#6f3c06]">
            Une proposition de l&apos;assistant est en aperçu : appliquez-la ou annulez-la avant de modifier à la main.
          </div>
        )}
        <fieldset disabled={locked && tab !== "publish"} className="contents">
          {tab === "section" && <ContentPanel editor={editor} />}
          {tab === "pages" && <PagesPanel editor={editor} />}
          {tab === "style" && <StylePanel editor={editor} />}
          {tab === "infos" && <InfosPanel editor={editor} />}
          {tab === "seo" && <SeoPanel editor={editor} />}
        </fieldset>
        {tab === "publish" && publishPanel}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ contenu

function sectionTitle(section: Section): string {
  const s = section as Record<string, unknown>;
  const title = typeof s.title === "string" && s.title.trim() ? s.title : "";
  return title.length > 42 ? `${title.slice(0, 40)}…` : title;
}

function ContentPanel({ editor }: { editor: EditorApi }) {
  const { page, selection } = editor;
  const section = selection ? page.sections.find((s) => s.id === selection.sectionId) : undefined;
  if (section) return <SectionEditor editor={editor} section={section} />;
  return <SectionList editor={editor} />;
}

function SectionList({ editor }: { editor: EditorApi }) {
  const { page, run, select, readOnly } = editor;
  const [type, setType] = useState<SectionType>("features");
  return (
    <>
      <PanelSection title={`Sections de la page « ${page.title} »`}>
        <p className="text-xs text-muted">Cliquez sur une section dans l&apos;aperçu ou dans cette liste pour la modifier.</p>
        <ol className="flex flex-col gap-1.5">
          {page.sections.map((s, index) => (
            <li key={s.id} className={cn("flex items-center gap-1 rounded-xl border border-line px-2 py-1.5", s.hidden && "opacity-60")}>
              <button type="button" onClick={() => select({ sectionId: s.id }, true)} className="flex min-h-9 min-w-0 flex-1 flex-col items-start px-1 text-left">
                <span className="text-[13px] font-semibold">{SECTION_LABELS[s.type]}</span>
                {sectionTitle(s) && <span className="w-full truncate text-xs text-muted">{sectionTitle(s)}</span>}
              </button>
              <IconButton label="Monter" disabled={readOnly || index === 0} onClick={() => run([{ op: "moveSection", pageId: page.id, sectionId: s.id, direction: "up" }])}>
                <ArrowUp />
              </IconButton>
              <IconButton label="Descendre" disabled={readOnly || index === page.sections.length - 1} onClick={() => run([{ op: "moveSection", pageId: page.id, sectionId: s.id, direction: "down" }])}>
                <ArrowDown />
              </IconButton>
              <IconButton label={s.hidden ? "Afficher" : "Masquer"} disabled={readOnly} onClick={() => run([{ op: "setSectionProps", pageId: page.id, sectionId: s.id, hidden: !s.hidden }])}>
                {s.hidden ? <EyeOff /> : <Eye />}
              </IconButton>
            </li>
          ))}
        </ol>
        {page.sections.length === 0 && <p className="text-sm text-muted">Cette page est vide : ajoutez une première section.</p>}
      </PanelSection>
      <PanelSection title="Ajouter une section">
        <div className="flex gap-2">
          <select
            aria-label="Type de section"
            value={type}
            disabled={readOnly}
            onChange={(e) => setType(e.target.value as SectionType)}
            className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-sm"
          >
            {SECTION_TYPES.map((t) => (
              <option key={t} value={t}>
                {SECTION_LABELS[t]}
              </option>
            ))}
          </select>
          <Button
            type="button"
            size="sm"
            className="h-10"
            disabled={readOnly}
            onClick={() => {
              const before = new Set(page.sections.map((s) => s.id));
              if (!run([{ op: "addSection", pageId: page.id, sectionType: type }])) return;
              const created = editor.latestSite().pages.find((p) => p.id === page.id)?.sections.find((s) => !before.has(s.id));
              if (created) select({ sectionId: created.id }, true);
            }}
          >
            <Plus aria-hidden="true" />
            Ajouter
          </Button>
        </div>
        {(type === "testimonials" || type === "stats") && (
          <p className="text-xs text-muted">Le contenu de départ est à remplacer par de vrais avis ou de vrais chiffres : la plateforme n&apos;en invente pas.</p>
        )}
      </PanelSection>
    </>
  );
}

const TONES = [
  { id: "default", label: "Fond normal" },
  { id: "muted", label: "Fond doux" },
  { id: "primary", label: "Couleur principale" },
  { id: "dark", label: "Fond sombre" },
];

function SectionEditor({ editor, section }: { editor: EditorApi; section: Section }) {
  const { page, run, select, readOnly, selection } = editor;
  const index = page.sections.findIndex((s) => s.id === section.id);
  const fields = useMemo(() => fieldsOf(section), [section]);
  const rootRef = useRef<HTMLDivElement>(null);

  // Clic sur un texte dans l'aperçu : le champ correspondant est ouvert et sélectionné.
  useEffect(() => {
    if (!selection?.path || !rootRef.current) return;
    const el = rootRef.current.querySelector<HTMLElement>(`[data-field-path="${selection.path.replace(/"/g, "")}"]`);
    if (!el) return;
    for (let node = el.parentElement; node && node !== rootRef.current; node = node.parentElement) {
      if (node instanceof HTMLDetailsElement) node.open = true;
    }
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.focus({ preventScroll: true });
  }, [selection?.path, section.id]);

  const variants = VARIANTS[section.type];
  return (
    <div ref={rootRef}>
      <div className="sticky top-0 z-10 flex flex-col gap-2 border-b border-line bg-white px-4 py-3">
        <button type="button" onClick={() => select(null)} className="flex w-fit items-center gap-1 text-xs font-semibold text-indigo hover:underline">
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          Toutes les sections
        </button>
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-bold">{SECTION_LABELS[section.type]}</h3>
          <div className="flex items-center">
            <IconButton label="Monter" disabled={readOnly || index === 0} onClick={() => run([{ op: "moveSection", pageId: page.id, sectionId: section.id, direction: "up" }])}>
              <ArrowUp />
            </IconButton>
            <IconButton label="Descendre" disabled={readOnly || index === page.sections.length - 1} onClick={() => run([{ op: "moveSection", pageId: page.id, sectionId: section.id, direction: "down" }])}>
              <ArrowDown />
            </IconButton>
            <IconButton label="Dupliquer" disabled={readOnly} onClick={() => run([{ op: "duplicateSection", pageId: page.id, sectionId: section.id }])}>
              <Copy />
            </IconButton>
            <IconButton label={section.hidden ? "Afficher la section" : "Masquer la section"} disabled={readOnly} onClick={() => run([{ op: "setSectionProps", pageId: page.id, sectionId: section.id, hidden: !section.hidden }])}>
              {section.hidden ? <EyeOff /> : <Eye />}
            </IconButton>
          </div>
        </div>
        {section.hidden && <p className="text-xs text-muted">Section masquée : elle n&apos;apparaît pas sur le site publié.</p>}
      </div>

      {(section.type === "testimonials" || section.type === "stats") && (
        <div className="px-4 pt-4">
          <Alert tone="warning">
            {section.type === "testimonials"
              ? "N'affichez que de vrais avis, avec l'accord de leurs auteurs. La plateforme n'en invente jamais."
              : "N'affichez que des chiffres réels et vérifiables. La plateforme n'en invente jamais."}
          </Alert>
        </div>
      )}

      {section.type === "products" && (
        <div className="px-4 pt-4">
          <Alert tone="info">
            Cette section affiche les produits en vente de votre boutique. Ajoutez-les et fixez leurs prix dans{" "}
            <a href={`/app/boutique/${editor.projectId}/produits`} className="font-semibold underline">
              Boutique → Produits
            </a>
            .
          </Alert>
        </div>
      )}

      <PanelSection title="Mise en forme">
        <SelectField label="Fond de la section" value={section.tone} options={TONES} disabled={readOnly} onChange={(tone) => run([{ op: "setSectionProps", pageId: page.id, sectionId: section.id, tone: tone as Section["tone"] }])} />
        {variants && "variant" in section && (
          <SelectField label="Disposition" value={String(section.variant)} options={variants} disabled={readOnly} onChange={(variant) => run([{ op: "setSectionProps", pageId: page.id, sectionId: section.id, variant }])} />
        )}
      </PanelSection>

      <PanelSection title="Contenu">
        <FieldsEditor editor={editor} section={section} fields={fields} />
      </PanelSection>

      <PanelSection title="Supprimer">
        <p className="text-xs text-muted">La suppression reste annulable (Ctrl+Z) et les versions enregistrées conservent l&apos;ancien contenu.</p>
        <ConfirmButton
          disabled={readOnly}
          className="w-fit text-danger"
          onConfirm={() => {
            if (run([{ op: "removeSection", pageId: page.id, sectionId: section.id, destructive: true }])) {
              select(null);
              editor.notify("Section supprimée. Ctrl+Z pour annuler.", "info");
            }
          }}
        >
          <Trash2 aria-hidden="true" />
          Supprimer cette section
        </ConfirmButton>
      </PanelSection>
    </div>
  );
}

function FieldsEditor({ editor, section, fields }: { editor: EditorApi; section: Section; fields: FieldDef[] }) {
  const { page, apply, run, readOnly, projectId } = editor;
  const base = { pageId: page.id, sectionId: section.id };
  return (
    <div className="flex flex-col gap-3">
      {fields.map((field) => {
        switch (field.kind) {
          case "text":
          case "textarea": {
            const isHref = field.path.endsWith("href");
            return (
              <TextField
                key={field.path}
                path={field.path}
                label={field.label}
                value={String(getPath(section, field.path) ?? "")}
                multiline={field.kind === "textarea"}
                commitOnBlur={isHref}
                disabled={readOnly}
                onCommit={(value) => apply([{ op: "setText", ...base, path: field.path, value }], `text:${section.id}:${field.path}`)}
              />
            );
          }
          case "icon":
            return (
              <SelectField
                key={field.path}
                path={field.path}
                label={field.label}
                value={String(getPath(section, field.path) ?? "check")}
                options={ICON_NAMES.map((name) => ({ id: name, label: name }))}
                disabled={readOnly}
                onChange={(value) => run([{ op: "setText", ...base, path: field.path, value }])}
              />
            );
          case "flag":
            return <Toggle key={field.path} path={field.path} label={field.label} checked={Boolean(getPath(section, field.path))} disabled={readOnly} onChange={(value) => run([{ op: "setFlag", ...base, path: field.path, value }])} />;
          case "image":
            return (
              <ImageField
                key={field.path}
                path={field.path}
                label={field.label}
                image={getPath(section, field.path) as Image | undefined}
                projectId={projectId}
                disabled={readOnly}
                onChange={(image) => (image ? apply([{ op: "setImage", ...base, path: field.path, image }]) : null)}
              />
            );
          case "group":
            return (
              <fieldset key={field.path} className="flex flex-col gap-2 rounded-xl border border-line p-3">
                <legend className="px-1 text-[13px] font-semibold">{field.label}</legend>
                <FieldsEditor editor={editor} section={section} fields={field.fields} />
              </fieldset>
            );
          case "list":
            return (
              <fieldset key={field.path} className="flex flex-col gap-2">
                <legend className="mb-1 text-[13px] font-semibold">
                  {field.label} <span className="font-normal text-muted">({field.items.length})</span>
                </legend>
                {field.items.map((item) => (
                  <details key={item.index} className="group rounded-xl border border-line">
                    <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-[13px] font-medium [&::-webkit-details-marker]:hidden">
                      <span className="min-w-0 truncate">{item.label}</span>
                      <span className="text-xs text-muted group-open:hidden">Modifier</span>
                    </summary>
                    <div className="flex flex-col gap-3 border-t border-line p-3">
                      <FieldsEditor editor={editor} section={section} fields={item.fields} />
                      <ConfirmButton
                        disabled={readOnly}
                        confirmLabel="Confirmer le retrait"
                        className="w-fit text-danger"
                        onConfirm={() => run([{ op: "removeItem", ...base, listPath: field.path, index: item.index, destructive: true }])}
                      >
                        <Trash2 aria-hidden="true" />
                        Retirer
                      </ConfirmButton>
                    </div>
                  </details>
                ))}
                <Button type="button" variant="secondary" size="sm" className="w-fit" disabled={readOnly} onClick={() => run([{ op: "addItem", ...base, listPath: field.path }])}>
                  <Plus aria-hidden="true" />
                  Ajouter
                </Button>
              </fieldset>
            );
        }
      })}
    </div>
  );
}

function IconButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-ink/5 hover:text-ink disabled:opacity-35 [&_svg]:size-4"
    >
      {children}
    </button>
  );
}

// -------------------------------------------------------------------- pages

const PAGE_TEMPLATES = [
  { id: "blank", label: "Page vide" },
  { id: "about", label: "À propos" },
  { id: "services", label: "Services" },
  { id: "gallery", label: "Galerie" },
  { id: "pricing", label: "Tarifs" },
  { id: "faq", label: "Questions fréquentes" },
  { id: "contact", label: "Contact" },
] as const;

function PagesPanel({ editor }: { editor: EditorApi }) {
  const { site, page, apply, run, readOnly, limits, selectPage } = editor;
  const [title, setTitle] = useState("");
  const [template, setTemplate] = useState<(typeof PAGE_TEMPLATES)[number]["id"]>("blank");
  const full = site.pages.length >= limits.pagesPerSite;

  return (
    <>
      <PanelSection title="Pages du site">
        <ul className="flex flex-col gap-2">
          {site.pages.map((p) => (
            <li key={p.id}>
              <details className={cn("rounded-xl border", p.id === page.id ? "border-indigo" : "border-line")} open={p.id === page.id}>
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 [&::-webkit-details-marker]:hidden">
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-semibold">{p.title}</span>
                    <span className="truncate font-mono text-xs text-muted">/{p.slug}</span>
                  </span>
                  {p.id !== page.id && (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={(e) => {
                        e.preventDefault();
                        selectPage(p.id);
                      }}
                    >
                      Ouvrir
                    </Button>
                  )}
                </summary>
                <div className="flex flex-col gap-3 border-t border-line p-3">
                  <TextField label="Titre (menu)" value={p.title} maxLength={60} disabled={readOnly} onCommit={(value) => (value.trim() ? apply([{ op: "renamePage", pageId: p.id, title: value }], `page-title:${p.id}`) : "Le titre ne peut pas être vide")} />
                  {p.slug !== "" && (
                    <TextField
                      label="Adresse de la page"
                      value={p.slug}
                      commitOnBlur
                      hint="Lettres minuscules, chiffres et tirets."
                      disabled={readOnly}
                      onCommit={(value) => apply([{ op: "renamePage", pageId: p.id, title: p.title, slug: value }])}
                    />
                  )}
                  <Toggle label="Afficher dans le menu" checked={p.showInNav} disabled={readOnly} onChange={(showInNav) => run([{ op: "renamePage", pageId: p.id, title: p.title, showInNav }])} />
                  {p.slug === "" ? (
                    <p className="text-xs text-muted">La page d&apos;accueil ne peut pas être supprimée.</p>
                  ) : (
                    <ConfirmButton
                      disabled={readOnly}
                      className="w-fit text-danger"
                      onConfirm={() => {
                        if (run([{ op: "removePage", pageId: p.id, destructive: true }])) {
                          if (p.id === page.id) selectPage(site.pages[0].id);
                          editor.notify(`Page « ${p.title} » supprimée. Ctrl+Z pour annuler.`, "info");
                        }
                      }}
                    >
                      <Trash2 aria-hidden="true" />
                      Supprimer la page
                    </ConfirmButton>
                  )}
                </div>
              </details>
            </li>
          ))}
        </ul>
      </PanelSection>
      <PanelSection title="Nouvelle page">
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) return;
            const before = new Set(site.pages.map((p) => p.id));
            const op: EditOp = { op: "addPage", title: title.trim(), template };
            const error = apply([op]);
            if (error) return editor.notify(error, "danger");
            setTitle("");
            const created = editor.latestSite().pages.find((p) => !before.has(p.id));
            if (created) selectPage(created.id);
          }}
        >
          <Input aria-label="Titre de la nouvelle page" placeholder="Titre, ex. Nos réalisations" value={title} maxLength={60} disabled={readOnly || full} onChange={(e) => setTitle(e.target.value)} className="h-10 text-sm" />
          <select aria-label="Modèle de page" value={template} disabled={readOnly || full} onChange={(e) => setTemplate(e.target.value as typeof template)} className="h-10 rounded-xl border border-line bg-white px-3 text-sm">
            {PAGE_TEMPLATES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
          <Button type="submit" size="sm" className="h-10" disabled={readOnly || full || !title.trim()}>
            <Plus aria-hidden="true" />
            Ajouter la page
          </Button>
          {full && (
            <p className="text-xs text-muted">
              Votre offre {limits.planName} permet {limits.pagesPerSite} pages par site.
            </p>
          )}
        </form>
      </PanelSection>
    </>
  );
}

// -------------------------------------------------------------------- style

const PALETTE_LABELS: [keyof Palette, string][] = [
  ["primary", "Couleur principale"],
  ["accent", "Couleur d'accent"],
  ["background", "Fond"],
  ["surface", "Fond secondaire"],
  ["text", "Texte"],
  ["muted", "Texte secondaire"],
  ["onPrimary", "Texte sur la couleur principale"],
];

const AMBIANCES: { label: string; palette: Palette }[] = [
  { label: "Indigo", palette: paletteFrom("#2f2a85", "#fbfaf7", "#f2a03d") },
  { label: "Forêt", palette: paletteFrom("#1f5c3f", "#f7f5ef", "#c9a227") },
  { label: "Terre cuite", palette: paletteFrom("#b4532a", "#fbf6f0", "#2f4858") },
  { label: "Océan", palette: paletteFrom("#0b5c8a", "#f5f9fc", "#f2a03d") },
  { label: "Nuit et or", palette: paletteFrom("#c9a227", "#111214", "#e9d8a6") },
  { label: "Rose poudré", palette: paletteFrom("#a63d5f", "#fdf7f8", "#3b2f63") },
];

const fontOptions = FONT_IDS.map((id) => ({ id, label: `${FONTS[id].label} (${FONTS[id].kind === "serif" ? "à empattements" : "linéale"})` }));

function StylePanel({ editor }: { editor: EditorApi }) {
  const { site, run, apply, readOnly, limits } = editor;
  const { theme } = site;
  return (
    <>
      <PanelSection title="Ambiances">
        <div className="grid grid-cols-3 gap-2">
          {AMBIANCES.map((a) => (
            <button
              key={a.label}
              type="button"
              disabled={readOnly}
              onClick={() => run([{ op: "setPalette", colors: a.palette }])}
              className="flex flex-col gap-1.5 rounded-xl border border-line p-2 text-left text-xs font-semibold hover:border-ink disabled:opacity-50"
            >
              <span className="flex h-6 overflow-hidden rounded-md">
                <span className="flex-1" style={{ background: a.palette.primary }} />
                <span className="flex-1" style={{ background: a.palette.accent }} />
                <span className="flex-1 border-l border-line" style={{ background: a.palette.background }} />
              </span>
              {a.label}
            </button>
          ))}
        </div>
      </PanelSection>
      <PanelSection title="Couleurs">
        <p className="text-xs text-muted">Les couleurs de texte sont corrigées automatiquement si elles deviennent difficiles à lire (contraste 4,5:1 minimum).</p>
        {PALETTE_LABELS.map(([key, label]) => (
          <ColorField key={key} label={label} value={theme.palette[key]} disabled={readOnly} onChange={(value) => apply([{ op: "setPalette", colors: { [key]: value } }], `palette:${key}`)} />
        ))}
      </PanelSection>
      <PanelSection title="Typographie">
        <SelectField label="Titres" value={theme.fonts.heading} options={fontOptions} disabled={readOnly} onChange={(heading) => run([{ op: "setFonts", heading: heading as FontId }])} />
        <SelectField label="Textes" value={theme.fonts.body} options={fontOptions} disabled={readOnly} onChange={(body) => run([{ op: "setFonts", body: body as FontId }])} />
        <SelectField
          label="Caractère"
          value={theme.style}
          disabled={readOnly}
          options={[
            { id: "minimal", label: "Sobre" },
            { id: "editorial", label: "Éditorial" },
            { id: "bold", label: "Affirmé" },
          ]}
          onChange={(style) => run([{ op: "setTheme", style: style as typeof theme.style }])}
        />
      </PanelSection>
      <PanelSection title="Formes, espacements, animations">
        <SelectField
          label="Arrondis"
          value={theme.radius}
          disabled={readOnly}
          options={[
            { id: "none", label: "Aucun" },
            { id: "sm", label: "Légers" },
            { id: "md", label: "Moyens" },
            { id: "lg", label: "Prononcés" },
          ]}
          onChange={(radius) => run([{ op: "setTheme", radius: radius as typeof theme.radius }])}
        />
        <SelectField
          label="Espacements"
          value={theme.density}
          disabled={readOnly}
          options={[
            { id: "compact", label: "Compacts" },
            { id: "normal", label: "Normaux" },
            { id: "airy", label: "Aérés" },
          ]}
          onChange={(density) => run([{ op: "setTheme", density: density as typeof theme.density }])}
        />
        <SelectField
          label="Animations"
          value={theme.animation}
          disabled={readOnly}
          options={[
            { id: "none", label: "Aucune" },
            { id: "subtle", label: "Discrètes" },
            { id: "premium", label: "Premium" },
          ]}
          onChange={(animation) => run([{ op: "setTheme", animation: animation as typeof theme.animation }])}
        />
        <p className="text-xs text-muted">Les animations ne jouent que sur le site publié et l&apos;aperçu complet ; elles respectent le réglage « réduire les animations » des visiteurs.</p>
      </PanelSection>
      <PanelSection title="Mention de la plateforme">
        <Toggle
          label="Afficher « Site créé avec… » en pied de page"
          checked={site.branding.showBadge}
          disabled={readOnly || (!limits.removeBadge && site.branding.showBadge)}
          hint={limits.removeBadge ? undefined : "Le retrait de la mention est inclus à partir de l'offre Starter."}
          onChange={(showBadge) => run([{ op: "setBranding", showBadge }])}
        />
      </PanelSection>
    </>
  );
}

// -------------------------------------------------------------------- infos

function InfosPanel({ editor }: { editor: EditorApi }) {
  const { site, apply, run, readOnly, projectId } = editor;
  const c = site.contact;
  const contactField = (key: "email" | "phone" | "whatsapp" | "address" | "hours", label: string, hint?: string, multiline = false) => (
    <TextField label={label} value={c[key]} hint={hint} multiline={multiline} disabled={readOnly} onCommit={(value) => apply([{ op: "setContact", [key]: value }], `contact:${key}`)} />
  );
  return (
    <>
      <PanelSection title="Identité">
        <TextField label="Nom de l'activité" value={site.identity.name} maxLength={80} disabled={readOnly} onCommit={(name) => (name.trim() ? apply([{ op: "setIdentity", name }], "identity:name") : "Le nom ne peut pas être vide")} />
        <TextField label="Accroche" value={site.identity.tagline} maxLength={160} disabled={readOnly} onCommit={(tagline) => apply([{ op: "setIdentity", tagline }], "identity:tagline")} />
        <ImageField label="Logo" image={site.identity.logo} projectId={projectId} disabled={readOnly} removeMode="none" onChange={(logo) => apply([{ op: "setIdentity", logo }])} />
        {site.identity.logo?.src && (
          <Toggle
            label="Afficher le nom à côté du logo"
            hint="Décochez si votre logo contient déjà le nom de l'activité."
            checked={site.identity.showName !== false}
            disabled={readOnly}
            onChange={(showName) => run([{ op: "setIdentity", showName }])}
          />
        )}
      </PanelSection>
      <PanelSection title="Coordonnées">
        <p className="text-xs text-muted">Elles s&apos;affichent dans le pied de page et la section Contact. Laissez vide ce que vous ne souhaitez pas publier : rien n&apos;est inventé.</p>
        {contactField("email", "E-mail")}
        {contactField("phone", "Téléphone")}
        {contactField("whatsapp", "WhatsApp", "Numéro au format international, ex. +225 07 00 00 00 00. Ajoute un bouton de discussion.")}
        {contactField("address", "Adresse", undefined, true)}
        {contactField("hours", "Horaires", undefined, true)}
      </PanelSection>
    </>
  );
}

// ---------------------------------------------------------------------- seo

function SeoPanel({ editor }: { editor: EditorApi }) {
  const { site, page, apply, readOnly } = editor;
  const title = page.slug === "" ? page.seo.title || site.seo.siteTitle : page.seo.title || `${page.title} · ${site.identity.name}`;
  const description = page.seo.description || site.seo.description;
  return (
    <>
      <PanelSection title="Aperçu dans un moteur de recherche">
        <div className="rounded-xl border border-line p-3">
          <p className="truncate text-xs text-muted">votre-site › {page.slug || "accueil"}</p>
          <p className="truncate text-[17px] text-[#1a0dab]">{title}</p>
          <p className="line-clamp-2 text-[13px] text-muted">{description}</p>
        </div>
      </PanelSection>
      <PanelSection title={`Page « ${page.title} »`}>
        <TextField label="Titre de la page" value={page.seo.title} maxLength={70} disabled={readOnly} onCommit={(value) => apply([{ op: "setSeo", pageId: page.id, title: value }], `seo:${page.id}:title`)} />
        <TextField label="Description" value={page.seo.description} maxLength={170} multiline disabled={readOnly} onCommit={(value) => apply([{ op: "setSeo", pageId: page.id, description: value }], `seo:${page.id}:description`)} />
      </PanelSection>
      <PanelSection title="Tout le site">
        <TextField label="Titre du site" value={site.seo.siteTitle} maxLength={70} disabled={readOnly} onCommit={(value) => apply([{ op: "setSeo", title: value }], "seo:site:title")} />
        <TextField label="Description par défaut" value={site.seo.description} maxLength={170} multiline disabled={readOnly} onCommit={(value) => apply([{ op: "setSeo", description: value }], "seo:site:description")} />
        <p className="text-xs text-muted">À la publication, la plateforme génère les balises title et description, les métadonnées de partage (Open Graph), le plan du site (sitemap.xml) et le fichier robots.txt.</p>
      </PanelSection>
    </>
  );
}
