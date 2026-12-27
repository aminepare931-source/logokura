import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

// Connexion paresseuse : la base n'est ouverte qu'au premier appel.
// Ainsi le build (et le site) fonctionne même si aucune URL de base n'est configurée ;
// seules les routes /api qui touchent la base renvoient alors une erreur.
// Runtime : on passe par le pooler Neon (DB_POOL_URL) pour multiplexer les connexions ;
// à défaut (dev local, docker), on retombe sur DATABASE_URL.
type DB = NodePgDatabase<typeof schema>;
const globalForDb = globalThis as unknown as { pool?: Pool; db?: DB };

function getDb(): DB {
  if (globalForDb.db) return globalForDb.db;
  const connectionString = process.env.DB_POOL_URL || process.env.DATABASE_URL;
  if (!connectionString) throw Object.assign(new Error("DB_POOL_URL / DATABASE_URL manquants"), { code: "DB_URL_MISSING" });
  let ok = false;
  try {
    ok = /^postgres(ql)?:$/.test(new URL(connectionString).protocol);
  } catch {
    /* adresse illisible */
  }
  if (!ok) throw Object.assign(new Error("DB_POOL_URL / DATABASE_URL invalide"), { code: "DB_URL_INVALID" });
  const pool = globalForDb.pool ?? new Pool({ connectionString, max: 10, connectionTimeoutMillis: 5000 });
  globalForDb.pool = pool;
  globalForDb.db = drizzle(pool, { schema });
  return globalForDb.db;
}

export const db = new Proxy({} as DB, {
  get(_t, prop) {
    const real = getDb() as unknown as Record<string | symbol, unknown>;
    const v = real[prop];
    return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(real) : v;
  },
});
export { schema };
