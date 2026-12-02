"use client";

import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button, Input, Textarea } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { Image } from "@/site/schema";
import { api, errorMessage } from "./api";

/**
 * Champ texte de l'inspecteur. La saisie est appliquée à chaque frappe si elle
 * est valide ; sinon le message d'erreur s'affiche et le site n'est pas modifié.
 */
export function TextField({
  label,
  value,
  onCommit,
  multiline = false,
  path,
  hint,
  maxLength,
  disabled,
  commitOnBlur = false,
}: {
  label: string;
  value: string;
  onCommit: (value: string) => string | null;
  multiline?: boolean;
  path?: string;
  hint?: string;
  maxLength?: number;
  disabled?: boolean;
  /** Applique seulement en quittant le champ (adresses de page, liens). */
  commitOnBlur?: boolean;
}) {
  const id = useId();
  const [local, setLocal] = useState(value);
  const [error, setError] = useState<string | null>(null);
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) {
      setLocal(value);
      setError(null);
    }
  }, [value]);

  const commit = (next: string) => setError(onCommit(next));
  const props = {
    id,
    value: local,
    disabled,
    "data-field-path": path,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
    onFocus: () => {
      focused.current = true;
    },
    onBlur: () => {
      focused.current = false;
      if (commitOnBlur && local !== value) commit(local);
    },
    onChange: (e: { target: { value: string } }) => {
      setLocal(e.target.value);
      if (!commitOnBlur) commit(e.target.value);
    },
  };

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="flex items-baseline justify-between gap-2 text-[13px] font-semibold text-ink">
        <span>{label}</span>
        {maxLength ? <span className={cn("font-normal tabular-nums", local.length > maxLength ? "text-danger" : "text-muted")}>{local.length}/{maxLength}</span> : null}
      </label>
      {multiline ? (
        <Textarea {...props} rows={Math.min(8, Math.max(3, Math.ceil(local.length / 42)))} className="text-sm" />
      ) : (
        <Input
          {...props}
          className="h-10 text-sm"
          onKeyDown={(e) => {
            if (commitOnBlur && e.key === "Enter") {
              e.preventDefault();
              commit(local);
            }
          }}
        />
      )}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-danger">
          Non appliqué : {error}
        </p>
      )}
    </div>
  );
}

export function Toggle({ label, checked, onChange, disabled, hint, path }: { label: string; checked: boolean; onChange: (value: boolean) => void; disabled?: boolean; hint?: string; path?: string }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className={cn("flex min-h-10 cursor-pointer items-center gap-3 text-sm", disabled && "cursor-not-allowed opacity-60")}>
        <input id={id} data-field-path={path} type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-indigo" />
        <span className="font-medium">{label}</span>
      </label>
      {hint && <p className="pl-7 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function SelectField({ label, value, options, onChange, disabled, path }: { label: string; value: string; options: { id: string; label: string }[]; onChange: (value: string) => void; disabled?: boolean; path?: string }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[13px] font-semibold">
        {label}
      </label>
      <select
        id={id}
        data-field-path={path}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full rounded-xl border border-line bg-white px-3 text-sm focus:border-indigo focus:outline-none focus:ring-2 focus:ring-indigo/15"
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function ColorField({ label, value, onChange, disabled }: { label: string; value: string; onChange: (value: string) => string | null; disabled?: boolean }) {
  const id = useId();
  const [text, setText] = useState(value);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setText(value), [value]);
  return (
    <div className="flex items-center gap-3">
      <input
        type="color"
        aria-label={`${label} (sélecteur)`}
        value={value}
        disabled={disabled}
        onChange={(e) => setError(onChange(e.target.value))}
        className="size-10 shrink-0 cursor-pointer rounded-lg border border-line bg-white p-1"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <label htmlFor={id} className="text-[13px] font-semibold">
          {label}
        </label>
        <input
          id={id}
          value={text}
          disabled={disabled}
          maxLength={7}
          onChange={(e) => {
            setText(e.target.value);
            if (/^#[0-9a-fA-F]{6}$/.test(e.target.value)) setError(onChange(e.target.value.toLowerCase()));
          }}
          className="h-8 w-28 rounded-lg border border-line px-2 font-mono text-xs uppercase"
        />
        {error && <p className="text-xs text-danger">{error}</p>}
      </div>
    </div>
  );
}

/** Bouton d'action destructive en deux temps : l'utilisateur doit confirmer. */
export function ConfirmButton({
  children,
  confirmLabel = "Confirmer la suppression",
  onConfirm,
  disabled,
  className,
  title,
}: {
  children: ReactNode;
  confirmLabel?: string;
  onConfirm: () => void;
  disabled?: boolean;
  className?: string;
  title?: string;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 6000);
    return () => clearTimeout(t);
  }, [armed]);
  if (armed) {
    return (
      <span className="inline-flex flex-wrap items-center gap-1">
        <Button
          type="button"
          variant="danger"
          size="sm"
          autoFocus
          onClick={() => {
            setArmed(false);
            onConfirm();
          }}
        >
          {confirmLabel}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setArmed(false)}>
          Annuler
        </Button>
      </span>
    );
  }
  return (
    <Button type="button" variant="ghost" size="sm" title={title} disabled={disabled} onClick={() => setArmed(true)} className={className}>
      {children}
    </Button>
  );
}

const ACCEPT = "image/png,image/jpeg,image/webp,image/gif";
const MAX_BYTES = 5 * 1024 * 1024;

/** Image : téléversement (contrôlé par le serveur), adresse https, texte alternatif. */
export function ImageField({
  label,
  image,
  projectId,
  onChange,
  disabled,
  path,
  removeMode = "placeholder",
}: {
  label: string;
  image: Image | undefined;
  projectId: string;
  onChange: (image: Image | null) => string | null;
  disabled?: boolean;
  path?: string;
  /** « placeholder » : revient à une illustration ; « none » : supprime l'image (logo). */
  removeMode?: "placeholder" | "none";
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const current: Image = image ?? { alt: "" };

  async function upload(file: File) {
    setError(null);
    if (file.size > MAX_BYTES) return setError("Image trop lourde (5 Mo maximum).");
    if (!ACCEPT.split(",").includes(file.type)) return setError("Formats acceptés : PNG, JPEG, WebP, GIF.");
    setBusy(true);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("projectId", projectId);
      const { asset } = await api<{ asset: { url: string } }>("/api/assets", { form });
      setError(onChange({ ...current, src: asset.url }));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <fieldset className="flex flex-col gap-2 rounded-xl border border-line p-3" data-field-path={path} tabIndex={-1}>
      <legend className="px-1 text-[13px] font-semibold">{label}</legend>
      <div className="flex items-center gap-3">
        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-paper text-[10px] text-muted">
          {current.src ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={current.src} alt="" className="size-full object-cover" />
          ) : (
            <span className="px-1 text-center leading-tight">Illustration</span>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button type="button" variant="secondary" size="sm" disabled={disabled || busy} onClick={() => fileRef.current?.click()}>
            {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ImagePlus aria-hidden="true" />}
            {current.src ? "Remplacer" : "Ajouter une photo"}
          </Button>
          {current.src && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled}
              onClick={() => setError(onChange(removeMode === "none" ? null : { alt: current.alt, placeholder: current.placeholder ?? { hue: 220, pattern: "waves" } }))}
            >
              <Trash2 aria-hidden="true" />
              Retirer
            </Button>
          )}
        </div>
        <input ref={fileRef} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      </div>
      <div className="flex gap-1.5">
        <input
          aria-label="Adresse https d'une image"
          placeholder="ou collez une adresse https://…"
          value={url}
          disabled={disabled}
          onChange={(e) => setUrl(e.target.value)}
          className="h-9 min-w-0 flex-1 rounded-lg border border-line px-2 text-xs"
        />
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={disabled || !url.trim()}
          onClick={() => {
            const err = onChange({ ...current, src: url.trim() });
            setError(err);
            if (!err) setUrl("");
          }}
        >
          Utiliser
        </Button>
      </div>
      <TextField label="Texte alternatif (accessibilité, référencement)" value={current.alt ?? ""} onCommit={(alt) => onChange({ ...current, alt })} maxLength={200} disabled={disabled} />
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}

export function PanelSection({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-b border-line px-4 py-4 last:border-b-0">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold">{title}</h3>
        {actions}
      </div>
      {children}
    </section>
  );
}
