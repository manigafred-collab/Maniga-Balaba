import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PLATFORM } from "@/config/platform";

// Modèles de pages légales. Ce ne sont PAS des textes juridiques validés :
// l'exploitant doit les compléter et les faire relire par un juriste.

const PAGES: Record<string, { title: string; sections: [string, string][] }> = {
  "mentions-legales": {
    title: "Mentions légales",
    sections: [
      ["Éditeur", "[Raison sociale, forme juridique, capital, adresse du siège, numéro d'immatriculation, directeur de la publication.]"],
      ["Hébergement", "[Nom, adresse et contact de l'hébergeur de la plateforme et des sites publiés.]"],
      ["Contact", `${PLATFORM.supportEmail}`],
    ],
  },
  conditions: {
    title: "Conditions d'utilisation",
    sections: [
      ["Objet", `${PLATFORM.name} permet de créer, modifier et publier des sites internet à l'aide de l'intelligence artificielle. [À compléter.]`],
      ["Contenus des utilisateurs", "Chaque utilisateur est responsable des contenus publiés sur son site, y compris les textes proposés par l'IA qu'il valide. Les contenus illicites, trompeurs ou portant atteinte aux droits de tiers sont interdits et peuvent entraîner la dépublication. [À compléter.]"],
      ["Abonnements et crédits", "[Durée, renouvellement, résiliation, remboursement, sort des crédits non utilisés.]"],
      ["Droit applicable", "[Pays et juridiction compétente.]"],
    ],
  },
  confidentialite: {
    title: "Politique de confidentialité",
    sections: [
      ["Données collectées", "Compte : nom, adresse e-mail, mot de passe (stocké sous forme chiffrée irréversible). Sites : contenus saisis et fichiers téléversés. Usage : journaux techniques et de sécurité."],
      ["Intelligence artificielle", "Vos descriptions et contenus sont transmis au fournisseur d'IA configuré par l'exploitant pour produire le site. [Nommer le fournisseur et ses engagements de conservation.]"],
      ["Formulaires des sites publiés", "Les messages envoyés par les visiteurs d'un site sont transmis à son propriétaire, qui en est responsable."],
      ["Vos droits", `[Droits d'accès, de rectification, d'effacement et autorité de contrôle compétente.] Contact : ${PLATFORM.supportEmail}`],
    ],
  },
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const page = PAGES[(await params).slug];
  return page ? { title: page.title } : {};
}

export default async function LegalPage({ params }: { params: Promise<{ slug: string }> }) {
  const page = PAGES[(await params).slug];
  if (!page) notFound();
  return (
    <div className="mx-auto max-w-3xl px-5 py-16">
      <h1 className="font-display text-5xl font-semibold tracking-tight">{page.title}</h1>
      <p className="mt-4 rounded-xl bg-saffron-soft px-4 py-3 text-sm text-[#5c3305]">Modèle à compléter par l&apos;exploitant et à faire valider par un juriste.</p>
      <div className="mt-10 flex flex-col gap-8">
        {page.sections.map(([title, text]) => (
          <section key={title} className="flex flex-col gap-2">
            <h2 className="text-xl font-semibold">{title}</h2>
            <p className="leading-relaxed text-muted">{text}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
