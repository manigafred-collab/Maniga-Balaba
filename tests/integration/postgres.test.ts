import { after, describe, it } from "node:test";
import { serviceSuite } from "../shared/service-suite";

// Mêmes tests que sur le dépôt en mémoire, cette fois sur une vraie base
// PostgreSQL (service « postgres » de GitHub Actions). Sans DATABASE_URL, ces
// tests sont explicitement marqués « ignorés » : ils ne sont pas comptés comme réussis.

const url = process.env.DATABASE_URL;

if (!url) {
  describe("PostgreSQL", () => {
    it("tests d'intégration", { skip: "DATABASE_URL absent : base PostgreSQL non disponible" }, () => {});
  });
} else {
  type PgRepo = ReturnType<typeof import("@/server/db/postgres").createPostgresRepository>;
  let pending: Promise<PgRepo> | null = null;
  const connect = () => (pending ??= import("@/server/db/postgres").then((m) => m.createPostgresRepository(url, { max: 4 })));
  after(async () => {
    if (pending) await (await pending).end();
  });
  serviceSuite("PostgreSQL", async () => {
    const repo = await connect();
    const tables = await repo.sql<{ tablename: string }[]>`select tablename from pg_tables where schemaname = 'public' and tablename <> 'schema_migrations'`;
    if (tables.length) await repo.sql.unsafe(`truncate ${tables.map((t) => `"${t.tablename}"`).join(", ")} cascade`);
    return repo;
  });
}
