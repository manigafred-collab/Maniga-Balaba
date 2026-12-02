import Link from "next/link";
import { Card } from "@/components/ui";
import { requireStaff } from "@/server/auth/guard";
import { SECTORS } from "@/templates";

export default async function AdminTemplates() {
  await requireStaff();
  return (
    <>
      <h1 className="font-display text-4xl font-semibold tracking-tight">Modèles</h1>
      <p className="text-sm text-muted">
        Les {SECTORS.length} modèles sectoriels sont définis dans le code (src/templates/sectors.ts) et versionnés avec lui : toute modification passe par une revue et les
        tests automatiques (schéma, contraste, rendu).
      </p>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SECTORS.map((s) => (
          <li key={s.id}>
            <Card className="flex h-full flex-col gap-1 p-4">
              <p className="font-semibold">{s.label}</p>
              <p className="text-xs text-muted">identifiant : {s.id}</p>
              <Link href={`/modeles/${s.id}`} className="mt-auto pt-2 text-sm font-semibold text-indigo" target="_blank">
                Voir la démonstration
              </Link>
            </Card>
          </li>
        ))}
      </ul>
    </>
  );
}
