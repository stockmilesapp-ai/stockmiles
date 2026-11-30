import { readFileSync } from 'node:fs';
import { rootCertificates } from 'node:tls';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export function isLocalDatabase(databaseUrl: string): boolean {
  return LOCAL_HOSTS.has(new URL(databaseUrl).hostname);
}

// Supabase signs its database certificates with its own CA (valid until April 2031).
const supabaseCa = readFileSync(new URL('./supabase-ca.crt', import.meta.url), 'utf8');

// Local Docker has no TLS. Any other database must use TLS with a certificate we trust,
// so nobody on the way can read or change the data.
export function connectionOptions(databaseUrl: string): pg.PoolConfig {
  if (isLocalDatabase(databaseUrl)) return { connectionString: databaseUrl };
  const url = new URL(databaseUrl);
  // pg lets these URL parameters override `ssl` below, which could switch TLS checks off.
  for (const name of [...url.searchParams.keys()]) {
    if (name.startsWith('ssl') || name === 'uselibpqcompat') url.searchParams.delete(name);
  }
  return {
    connectionString: url.toString(),
    ssl: { ca: [...rootCertificates, supabaseCa], rejectUnauthorized: true },
  };
}

// The only way into the database. Nothing else in the app imports 'pg';
// createDb below wraps this same pool with Drizzle.
export function createPool(databaseUrl: string): pg.Pool {
  return new pg.Pool({
    ...connectionOptions(databaseUrl),
    max: 10,
    // Fail fast when the database is unreachable, instead of hanging the request.
    connectionTimeoutMillis: 5_000,
  });
}

// Typed queries over the same pool. casing must match drizzle.config.ts:
// googleSub in TypeScript is google_sub in the database.
export function createDb(pool: pg.Pool) {
  return drizzle(pool, { casing: 'snake_case' });
}

export type Db = ReturnType<typeof createDb>;
