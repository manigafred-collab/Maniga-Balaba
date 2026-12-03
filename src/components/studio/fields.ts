import type { Section } from "@/site/schema";

// Description des champs modifiables d'une section, déduite de ses données :
// l'inspecteur n'a pas besoin d'un formulaire écrit à la main par type de section.

export type FieldDef =
  | { kind: "text" | "textarea" | "icon"; path: string; label: string }
  | { kind: "flag"; path: string; label: string }
  | { kind: "image"; path: string; label: string }
  | { kind: "group"; path: string; label: string; fields: FieldDef[] }
  | { kind: "list"; path: string; label: string; textItems: boolean; items: { index: number; label: string; fields: FieldDef[] }[] };

const LABELS: Record<string, string> = {
  eyebrow: "Surtitre",
  title: "Titre",
  subtitle: "Sous-titre",
  text: "Texte",
  body: "Texte",
  label: "Libellé",
  href: "Lien (/page, https://…, mailto:, tel:)",
  primaryCta: "Bouton principal",
  secondaryCta: "Bouton secondaire",
  cta: "Bouton",
  q: "Question",
  a: "Réponse",
  name: "Nom",
  role: "Rôle",
  description: "Description",
  price: "Prix",
  period: "Période",
  quote: "Citation (avis réel d'un client)",
  author: "Auteur",
  value: "Valeur",
  image: "Image",
  images: "Images",
  items: "Éléments",
  plans: "Formules",
  features: "Inclus",
  members: "Membres",
  categories: "Catégories",
  highlights: "Points clés",
  tags: "Étiquettes",
  icon: "Icône",
  alt: "Texte alternatif",
  showForm: "Afficher le formulaire",
  showDetails: "Afficher les coordonnées",
  highlighted: "Mettre en avant",
  category: "Catégorie affichée (vide : tous les produits)",
};

const ITEM_LABELS: Record<string, string> = {
  items: "Élément",
  images: "Image",
  plans: "Formule",
  features: "Ligne",
  members: "Membre",
  categories: "Catégorie",
  highlights: "Point clé",
  tags: "Étiquette",
};

const LONG = new Set(["text", "body", "subtitle", "a", "description", "quote"]);
/** Propriétés gérées ailleurs (actions de section) ou techniques. */
const SKIP = new Set(["id", "type", "hidden", "tone", "variant", "placeholder", "src", "layout", "limit"]);

export function labelFor(key: string): string {
  return LABELS[key] ?? key;
}

function isImage(value: unknown): boolean {
  return !!value && typeof value === "object" && !Array.isArray(value) && ("placeholder" in value || "src" in value || "alt" in value) && !("label" in value);
}

function itemTitle(item: unknown, key: string, index: number): string {
  if (typeof item === "string") return item.trim() || `${ITEM_LABELS[key] ?? "Élément"} ${index + 1}`;
  if (item && typeof item === "object") {
    const o = item as Record<string, unknown>;
    const name = [o.title, o.name, o.q, o.author, o.value, o.alt].find((v) => typeof v === "string" && v.trim());
    if (typeof name === "string") return name.length > 48 ? `${name.slice(0, 46)}…` : name;
  }
  return `${ITEM_LABELS[key] ?? "Élément"} ${index + 1}`;
}

function fieldsOfObject(obj: Record<string, unknown>, prefix: string): FieldDef[] {
  const out: FieldDef[] = [];
  for (const [key, value] of Object.entries(obj)) {
    if (SKIP.has(key)) continue;
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") {
      out.push({ kind: key === "icon" ? "icon" : LONG.has(key) ? "textarea" : "text", path, label: labelFor(key) });
    } else if (typeof value === "boolean") {
      out.push({ kind: "flag", path, label: labelFor(key) });
    } else if (isImage(value)) {
      out.push({ kind: "image", path, label: labelFor(key) });
    } else if (Array.isArray(value)) {
      const textItems = value.length === 0 ? ["highlights", "tags", "features"].includes(key) : typeof value[0] === "string";
      out.push({
        kind: "list",
        path,
        label: labelFor(key),
        textItems,
        items: value.map((item, index) => ({
          index,
          label: itemTitle(item, key, index),
          fields:
            typeof item === "string"
              ? [{ kind: "text", path: `${path}.${index}`, label: `${ITEM_LABELS[key] ?? "Élément"} ${index + 1}` }]
              : isImage(item)
                ? [{ kind: "image", path: `${path}.${index}`, label: "Image" }]
                : fieldsOfObject(item as Record<string, unknown>, `${path}.${index}`),
        })),
      });
    } else if (value && typeof value === "object") {
      out.push({ kind: "group", path, label: labelFor(key), fields: fieldsOfObject(value as Record<string, unknown>, path) });
    }
  }
  return out;
}

export function fieldsOf(section: Section): FieldDef[] {
  return fieldsOfObject(section as unknown as Record<string, unknown>, "");
}

/** Lit une valeur par chemin pointé ("items.1.title"). */
export function getPath(root: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((node, key) => (node && typeof node === "object" ? (node as Record<string, unknown>)[key] : undefined), root);
}

/** Variantes de mise en page proposées par type de section. */
export const VARIANTS: Partial<Record<Section["type"], { id: string; label: string }[]>> = {
  hero: [
    { id: "split", label: "Texte et image côte à côte" },
    { id: "centered", label: "Centré" },
    { id: "banner", label: "Grande bannière" },
  ],
  features: [
    { id: "grid", label: "Grille" },
    { id: "bento", label: "Mosaïque" },
    { id: "list", label: "Liste" },
  ],
};

