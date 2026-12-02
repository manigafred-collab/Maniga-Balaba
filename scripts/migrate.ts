import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import postgres from "postgres";

// Applique les fichiers db/migrations/*.sql dans l'ordre, une seule fois chacun,
// chacun dans une transaction. Utilisation : DATABASE_URL=… npm run db:migrate

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL manquant.");
    process.exit(1);
  }
  const local = /@(localhost|127\.0\.0\.1|postgres)[:/]/.test(url) || process.env.DATABASE_SSL === "disable";
  const sql = postgres(url, { max: 1, ssl: local ? false : "require", onnotice: () => {} });
  try {
    await sql`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
    const applied = new Set((await sql<{ name: string }[]>`select name from schema_migrations`).map((r) => r.name));
    const dir = path.join(process.cwd(), "db", "migrations");
    const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
    for (const file of files) {
      if (applied.has(file)) continue;
      const content = await readFile(path.join(dir, file), "utf8");
      await sql.begin(async (tx) => {
        await tx.unsafe(content);
        await tx`insert into schema_migrations (name) values (${file})`;
      });
      console.log(`appliquée : ${file}`);
    }
    console.log(`base à jour (${files.length} migration(s) connue(s)).`);
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((error) => {
  console.error("Échec de la migration :", error instanceof Error ? error.message : error);
  process.exit(1);
});
