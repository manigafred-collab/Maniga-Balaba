import type { SectionType } from "@/site/constants";
import type { Page, Section } from "@/site/schema";

// Contenu de départ des sections et pages ajoutées dans l'éditeur.
// Les informations propres au client restent entre crochets.

export const SECTION_LABELS: Record<SectionType, string> = {
  hero: "Bandeau d'accueil",
  features: "Points forts",
  services: "Services",
  about: "À propos",
  gallery: "Galerie",
  testimonials: "Témoignages",
  pricing: "Tarifs",
  faq: "Questions fréquentes",
  contact: "Contact",
  cta: "Appel à l'action",
  team: "Équipe",
  menu: "Carte / menu",
  listings: "Annonces / catalogue",
  stats: "Chiffres clés",
  text: "Texte libre",
  products: "Produits de la boutique",
};

const ph = (n: number) => ({ alt: "[Décrivez cette image]", placeholder: { hue: (200 + n * 37) % 360, pattern: (["waves", "grid", "blob", "stripes"] as const)[n % 4] } });

export function defaultSection(type: SectionType, id: string): Section {
  const base = { id, hidden: false, tone: "default" as const };
  switch (type) {
    case "hero":
      return { ...base, type, variant: "centered", eyebrow: "", title: "[Votre titre principal]", subtitle: "[Une phrase qui explique ce que vous proposez]", primaryCta: { label: "Nous contacter", href: "/contact" }, image: ph(0) };
    case "features":
      return { ...base, type, variant: "grid", title: "Nos points forts", subtitle: "", items: [{ icon: "check", title: "[Point fort 1]", text: "[Description]" }, { icon: "star", title: "[Point fort 2]", text: "[Description]" }, { icon: "heart", title: "[Point fort 3]", text: "[Description]" }] };
    case "services":
      return { ...base, type, title: "Nos services", subtitle: "", items: [{ title: "[Service 1]", text: "[Description]", price: "" }, { title: "[Service 2]", text: "[Description]", price: "" }] };
    case "about":
      return { ...base, type, title: "À propos", text: "[Présentez votre activité, votre histoire et votre équipe.]", highlights: [] };
    case "gallery":
      return { ...base, type, title: "Galerie", subtitle: "", images: [0, 1, 2, 3, 4, 5].map(ph) };
    case "testimonials":
      return { ...base, type, title: "Ils nous font confiance", items: [{ quote: "[Collez ici un avis réel d'un client, avec son accord]", author: "[Prénom N.]", role: "" }] };
    case "pricing":
      return { ...base, type, title: "Tarifs", subtitle: "", plans: [{ name: "[Formule]", price: "[Votre prix]", period: "", features: ["[Ce qui est inclus]"], highlighted: false, cta: { label: "Choisir", href: "/contact" } }] };
    case "faq":
      return { ...base, type, tone: "muted", title: "Questions fréquentes", items: [{ q: "[Question fréquente]", a: "[Réponse]" }] };
    case "contact":
      return { ...base, type, title: "Contactez-nous", text: "", showForm: true, showDetails: true };
    case "cta":
      return { ...base, type, tone: "primary", title: "[Invitation à passer à l'action]", text: "", cta: { label: "Nous contacter", href: "/contact" } };
    case "team":
      return { ...base, type, title: "Notre équipe", members: [{ name: "[Nom]", role: "[Rôle]", image: ph(1) }] };
    case "menu":
      return { ...base, type, title: "Notre carte", categories: [{ name: "[Catégorie]", items: [{ name: "[Plat]", description: "[Description]", price: "[Prix]" }] }] };
    case "listings":
      return { ...base, type, title: "[Titre du catalogue]", subtitle: "", items: [0, 1, 2].map((n) => ({ title: `[Élément ${n + 1}]`, subtitle: "[Détails]", price: "[Prix]", image: ph(n + 2), tags: [], cta: { label: "Se renseigner", href: "/contact" } })) };
    case "stats":
      return { ...base, type, title: "", items: [{ value: "[Chiffre réel]", label: "[Ce qu'il mesure]" }] };
    case "text":
      return { ...base, type, title: "[Titre]", body: "[Votre texte]" };
    case "products":
      return { ...base, type, title: "Nos produits", subtitle: "", category: "", limit: 12, layout: "grid" };
  }
}

export type PageTemplate = "blank" | "contact" | "about" | "services" | "gallery" | "faq" | "pricing";

export function defaultPage(template: PageTemplate, id: string, slug: string, title: string, newId: (t: SectionType) => string): Page {
  const sections: Record<PageTemplate, SectionType[]> = {
    blank: ["hero"],
    contact: ["contact"],
    about: ["about", "team"],
    services: ["services", "cta"],
    gallery: ["gallery"],
    faq: ["faq", "cta"],
    pricing: ["pricing", "faq"],
  };
  return {
    id,
    slug,
    title,
    showInNav: true,
    seo: { title: title.slice(0, 70), description: "" },
    sections: sections[template].map((t) => defaultSection(t, newId(t))),
  };
}
