import type { FontId, SectionType } from "@/site/constants";
import { mix } from "@/site/color";
import type { Page, SiteConfig } from "@/site/schema";
import { slugify, type EditOp } from "./operations";

// Compréhension locale des demandes les plus courantes. Elle sert en mode
// simulé (sans clé IA) et de secours si l'IA échoue. Les demandes qu'elle ne
// sait pas traiter sont signalées honnêtement, sans modification.

export interface EditProposal {
  summary: string;
  operations: EditOp[];
  /** Vrai si la demande demande une vraie IA (réécriture de textes, etc.). */
  needsAI?: boolean;
}

function norm(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[’']/g, " ");
}

/** Couleurs nommées, de la plus précise à la plus générale. */
export const NAMED_COLORS: [string, string][] = [
  ["bleu nuit", "#0f1b33"],
  ["bleu marine", "#14213d"],
  ["bleu ciel", "#7cc4ef"],
  ["bleu canard", "#0e5e6f"],
  ["vert fonce", "#1f3b2d"],
  ["vert sapin", "#1f3b2d"],
  ["vert olive", "#6b7a2e"],
  ["vert menthe", "#9ad9c0"],
  ["rouge bordeaux", "#6d1a2a"],
  ["bordeaux", "#6d1a2a"],
  ["terracotta", "#b5573a"],
  ["gris anthracite", "#2b2f36"],
  ["anthracite", "#2b2f36"],
  ["gris clair", "#eef0f2"],
  ["creme", "#faf6ee"],
  ["beige", "#efe6d6"],
  ["ivoire", "#fbf8f1"],
  ["dore", "#c69a3b"],
  ["or", "#c69a3b"],
  ["turquoise", "#1aa6a0"],
  ["corail", "#f06a4d"],
  ["violet", "#6d28d9"],
  ["rose", "#db2777"],
  ["orange", "#ea7a16"],
  ["jaune", "#e8b20c"],
  ["marron", "#6f4a2f"],
  ["noir", "#111111"],
  ["blanc", "#ffffff"],
  ["gris", "#6b7280"],
  ["rouge", "#c62828"],
  ["vert", "#15803d"],
  ["bleu", "#1d4ed8"],
];

function findColor(text: string): string | null {
  const hex = text.match(/#[0-9a-f]{6}\b/);
  if (hex) return hex[0];
  for (const [name, value] of NAMED_COLORS) {
    if (new RegExp(`\\b${name}\\b`).test(text)) return value;
  }
  return null;
}

const SECTION_WORDS: [RegExp, SectionType][] = [
  [/(section|liste|grille|vitrine) (de |des )?produits|mes produits|la boutique/, "products"],
  [/galerie de (proprietes|biens|logements|maisons|appartements|produits|voitures|vehicules|chambres)|annonces|catalogue|liste de (biens|produits)/, "listings"],
  [/galerie|photos|portfolio/, "gallery"],
  [/faq|questions? frequentes?/, "faq"],
  [/temoignages?|avis clients?/, "testimonials"],
  [/equipe/, "team"],
  [/tarifs?|prix|formules?/, "pricing"],
  [/contact|formulaire/, "contact"],
  [/chiffres?|statistiques?/, "stats"],
  [/services?|prestations?/, "services"],
  [/menu|carte des plats|la carte/, "menu"],
  [/a propos|qui sommes nous|presentation/, "about"],
  [/points? forts?|avantages?/, "features"],
  [/appel a l action|bandeau d action/, "cta"],
  [/texte/, "text"],
];

const PAGE_TEMPLATES: [RegExp, "contact" | "about" | "services" | "gallery" | "faq" | "pricing", string][] = [
  [/contact/, "contact", "Contact"],
  [/a propos|qui sommes nous/, "about", "À propos"],
  [/services?|prestations?/, "services", "Services"],
  [/galerie|photos|realisations/, "gallery", "Galerie"],
  [/faq|questions/, "faq", "Questions fréquentes"],
  [/tarifs?|prix/, "pricing", "Tarifs"],
];

const FONT_MOODS: [RegExp, FontId, FontId, string][] = [
  [/elegant|chic|luxe|raffine/, "cormorant", "inter", "Cormorant Garamond et Inter"],
  [/moderne|tech|futuriste/, "space-grotesk", "inter", "Space Grotesk et Inter"],
  [/classique|serieux|institutionnel/, "libre-baskerville", "inter", "Libre Baskerville et Inter"],
  [/chaleureux|convivial|amical/, "fraunces", "dm-sans", "Fraunces et DM Sans"],
  [/simple|lisible|sobre/, "inter", "inter", "Inter"],
];

export function interpretRequest(request: string, site: SiteConfig, currentPage: Page): EditProposal {
  const t = norm(request);
  const ops: EditOp[] = [];
  const notes: string[] = [];

  // Couleurs
  const color = findColor(t);
  if (color && /(fond|arriere plan|background)/.test(t)) {
    const dark = /nuit|marine|noir|anthracite|fonce|sombre/.test(t) || color === "#111111";
    ops.push({
      op: "setPalette",
      colors: {
        background: color,
        surface: mix(color, dark ? "#ffffff" : "#000000", dark ? 0.08 : 0.04),
        text: dark ? "#f4f4f2" : "#16181d",
        muted: dark ? "#c4c8d0" : "#4b5563",
      },
    });
    notes.push("couleur de fond modifiée, textes ajustés pour rester lisibles");
  } else if (color && /(principal|bouton|accent|couleur|theme|titre)/.test(t)) {
    ops.push({ op: "setPalette", colors: /accent/.test(t) ? { accent: color } : { primary: color, accent: color } });
    notes.push("couleur principale modifiée");
  } else if (/mode sombre|theme sombre|fond sombre/.test(t)) {
    ops.push({ op: "setPalette", colors: { background: "#0f1115", surface: "#1a1d23", text: "#f4f4f2", muted: "#c4c8d0" } });
    notes.push("passage en thème sombre");
  } else if (/mode clair|theme clair|fond clair/.test(t)) {
    ops.push({ op: "setPalette", colors: { background: "#ffffff", surface: "#f5f6f7", text: "#16181d", muted: "#4b5563" } });
    notes.push("passage en thème clair");
  }

  // Animations
  if (/anim/.test(t)) {
    if (/(sans|supprime|enleve|retire|desactive|aucune|pas d)/.test(t)) {
      ops.push({ op: "setTheme", animation: "none" });
      notes.push("animations désactivées");
    } else if (/(elegant|premium|plus|davantage|riche|fluide)/.test(t)) {
      ops.push({ op: "setTheme", animation: "premium" });
      notes.push("animations premium activées (apparitions en douceur, respect du réglage « réduire les animations »)");
    } else if (/(moins|discret|leger|subtil)/.test(t)) {
      ops.push({ op: "setTheme", animation: "subtle" });
      notes.push("animations plus discrètes");
    }
  }

  // Typographie
  if (/(police|typo|ecriture|font)/.test(t)) {
    const mood = FONT_MOODS.find(([re]) => re.test(t));
    if (mood) {
      ops.push({ op: "setFonts", heading: mood[1], body: mood[2] });
      notes.push(`polices : ${mood[3]}`);
    }
  }

  // Coins
  if (/coins? (plus )?(arrondi|rond)/.test(t)) {
    ops.push({ op: "setTheme", radius: "lg" });
    notes.push("coins arrondis");
  } else if (/coins? (carre|droit|net)/.test(t)) {
    ops.push({ op: "setTheme", radius: "none" });
    notes.push("coins droits");
  }

  // Téléphones
  if (/(telephone|mobile|smartphone|portable)/.test(t) && /(optimis|adapt|ameliore)/.test(t)) {
    ops.push({ op: "setTheme", density: "compact" });
    notes.push("espacements resserrés ; toutes les sections s'adaptent déjà à la largeur de l'écran");
  }

  // Pages
  const addPage = t.match(/(ajoute|cree|rajoute|nouvelle)\b.*\bpage\b(.*)/);
  if (addPage) {
    const rest = addPage[2];
    const tpl = PAGE_TEMPLATES.find(([re]) => re.test(rest));
    const existing = tpl && site.pages.find((p) => norm(p.title) === norm(tpl[2]) || p.slug === slugify(tpl[2]));
    if (tpl && existing) {
      notes.push(`une page « ${existing.title} » existe déjà`);
    } else {
      const title = tpl ? tpl[2] : request.replace(/.*page\s*(de|d'|du|des)?\s*/i, "").trim().slice(0, 40) || "Nouvelle page";
      ops.push({ op: "addPage", title: title.charAt(0).toUpperCase() + title.slice(1), template: tpl ? tpl[1] : "blank" });
      notes.push(`page « ${title} » ajoutée`);
    }
  } else {
    // Sections
    const addSection = /(ajoute|rajoute|insere|mets?|cree)\b/.test(t);
    const removeSection = /(supprime|enleve|retire|efface)\b/.test(t);
    const match = SECTION_WORDS.find(([re]) => re.test(t));
    if (match && addSection && !removeSection) {
      const ctaIndex = currentPage.sections.findIndex((s) => s.type === "cta" || s.type === "contact");
      const after = ctaIndex > 0 ? currentPage.sections[ctaIndex - 1].id : currentPage.sections.at(-1)?.id ?? null;
      ops.push({ op: "addSection", pageId: currentPage.id, sectionType: match[1], afterSectionId: after });
      notes.push(`section « ${match[1]} » ajoutée à la page ${currentPage.title}`);
    } else if (match && removeSection) {
      const target = currentPage.sections.find((s) => s.type === match[1]);
      if (target) {
        ops.push({ op: "removeSection", pageId: currentPage.id, sectionId: target.id, destructive: true });
        notes.push(`section « ${match[1]} » supprimée de la page ${currentPage.title}`);
      } else {
        notes.push(`aucune section « ${match[1]} » sur cette page`);
      }
    }
  }

  // Titre principal
  const newTitle = request.match(/titre[^«"“]*[«"“]\s*([^»"”]{2,140})\s*[»"”]/i);
  if (newTitle) {
    const hero = currentPage.sections.find((s) => s.type === "hero");
    if (hero) {
      ops.push({ op: "setText", pageId: currentPage.id, sectionId: hero.id, path: "title", value: newTitle[1].trim() });
      notes.push("titre principal modifié");
    }
  }

  if (ops.length === 0) {
    const needsAI = /(texte|redige|reecri|ecri|ameliore|clarte|seo|traduis|ton |commercial|slogan|accroche)/.test(t);
    return {
      summary: needsAI
        ? "Cette demande nécessite l'IA de rédaction, qui n'est pas configurée sur ce serveur (mode simulé). Vous pouvez modifier les textes directement dans l'aperçu."
        : notes[0]
          ? `Rien à modifier : ${notes[0]}.`
          : "Je n'ai pas compris cette demande. Essayez par exemple : « change le fond en bleu nuit », « ajoute une page de contact », « ajoute une FAQ ».",
      operations: [],
      needsAI,
    };
  }
  return { summary: `${notes.join(" ; ")}.`.replace(/^./, (c) => c.toUpperCase()), operations: ops };
}
