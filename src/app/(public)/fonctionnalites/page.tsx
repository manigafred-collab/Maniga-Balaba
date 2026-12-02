import type { Metadata } from "next";
import { Bot, Globe, History, LayoutTemplate, MonitorSmartphone, MousePointerClick, PenLine, Search, ShieldCheck, Sparkles } from "lucide-react";

export const metadata: Metadata = { title: "Fonctionnalités" };

const FEATURES = [
  { icon: Sparkles, title: "Génération Express", text: "Analyse de votre demande, choix du modèle, mise en page affichée en quelques secondes, puis textes rédigés page par page." },
  { icon: LayoutTemplate, title: "20 modèles sectoriels", text: "Restaurants, immobilier, santé, juridique, formation, hôtellerie, beauté, artisans… avec des variations de style, de couleurs et de structure." },
  { icon: MousePointerClick, title: "Éditeur visuel", text: "Cliquez sur un texte pour le modifier, changez couleurs et polices, déplacez, dupliquez ou masquez une section, ajoutez des pages." },
  { icon: Bot, title: "Assistant conversationnel", text: "« Ajoute une page de contact », « rends les animations plus élégantes » : la modification s'affiche en aperçu, vous l'acceptez ou non." },
  { icon: History, title: "Versions et annulation", text: "Annuler et rétablir, enregistrement automatique, versions nommées, restauration d'une version précédente sans rien perdre." },
  { icon: MonitorSmartphone, title: "Aperçu ordinateur, tablette, téléphone", text: "Le même rendu s'adapte à chaque largeur d'écran : ce que vous voyez est ce qui sera publié." },
  { icon: Search, title: "Référencement", text: "Titres et descriptions de chaque page, structure de titres correcte, textes alternatifs des images, données structurées." },
  { icon: Globe, title: "Publication et domaine", text: "Adresse gratuite sur la plateforme, puis votre propre domaine après vérification DNS. Dépublication et retour arrière en un clic." },
  { icon: ShieldCheck, title: "Sécurité", text: "Aucun code généré n'est exécuté, liens et images filtrés, comptes protégés, données isolées entre clients." },
  { icon: PenLine, title: "Vos contenus", text: "Logo et photos téléversés, formulaire de contact dont les messages vous sont transmis." },
];

export default function FeaturesPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16">
      <h1 className="font-display text-5xl font-semibold tracking-tight">Fonctionnalités</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">Tout ce qu&apos;il faut pour passer d&apos;une idée à un site publié, sans écrire une ligne de code.</p>
      <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-6">
            <Icon aria-hidden="true" className="size-6 text-indigo" />
            <h2 className="text-lg font-semibold">{title}</h2>
            <p className="leading-relaxed text-muted">{text}</p>
          </li>
        ))}
      </ul>
      <div className="mt-12 rounded-2xl border border-line bg-saffron-soft p-6 text-[15px] leading-relaxed text-[#5c3305]">
        <p className="font-semibold">En préparation</p>
        <p>
          Mode avancé avec génération de code en environnement isolé, paiement en ligne sur les boutiques, paiement des abonnements par Mobile Money. Ces
          fonctions ne sont pas encore disponibles.
        </p>
      </div>
    </div>
  );
}
