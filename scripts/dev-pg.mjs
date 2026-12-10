import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const DATA_DIR = path.resolve(process.cwd(), ".pgdata");
const MIGRATIONS_DIR = path.resolve(process.cwd(), "prisma", "migrations");
const HOST = "127.0.0.1";
const PORT = 5432;

async function ensureMigrations(db) {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS "_local_pg_migrations" (
      "name" TEXT PRIMARY KEY,
      "applied_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const entries = fs
    .readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  for (const dir of entries) {
    const sqlPath = path.join(MIGRATIONS_DIR, dir, "migration.sql");
    if (!fs.existsSync(sqlPath)) continue;

    const existing = await db.query(
      `SELECT 1 FROM "_local_pg_migrations" WHERE "name" = $1`,
      [dir]
    );
    if (existing.rows.length > 0) continue;

    console.log(`[dev-pg] Applying migration ${dir}...`);
    const sql = fs.readFileSync(sqlPath, "utf8");
    await db.exec(sql);
    await db.query(
      `INSERT INTO "_local_pg_migrations" ("name") VALUES ($1)`,
      [dir]
    );
  }
}

async function main() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new PGlite(DATA_DIR);
  await db.waitReady;
  await ensureMigrations(db);

  const server = new PGLiteSocketServer({
    db,
    host: HOST,
    port: PORT,
    maxConnections: 10,
  });

  await server.start();
  console.log(`[dev-pg] Local PostgreSQL ready on ${HOST}:${PORT} (${DATA_DIR})`);

  const shutdown = async () => {
    console.log("[dev-pg] Shutting down...");
    await server.stop().catch(() => {});
    await db.close().catch(() => {});
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("[dev-pg] Fatal error:", err);
  process.exit(1);
});
