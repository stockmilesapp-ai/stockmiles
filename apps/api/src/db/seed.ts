import { v7 as uuidv7 } from 'uuid';
import { createDb, createPool, type Db } from './client.ts';
import { assertMigrationAllowed } from './migrate.ts';
import { platformStaff } from './schema/platformStaff.ts';
import { platformStaffSeed } from './seedData.ts';

// Safe to run again: rows that are already there stay exactly as they are.
// Returns the emails that were added now.
export async function seed(db: Db, staff = platformStaffSeed): Promise<string[]> {
  const added = await db
    .insert(platformStaff)
    .values(staff.map((person) => ({ id: uuidv7(), ...person })))
    .onConflictDoNothing({ target: platformStaff.email })
    .returning({ email: platformStaff.email });
  return added.map(({ email }) => email);
}

// pnpm db:seed runs this file directly with DATABASE_URL from .env.
// Local databases only, unless MIGRATE_ALLOW_HOST names the host (see migrate.ts).
if (import.meta.main) {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is not set');
  assertMigrationAllowed(databaseUrl, process.env.MIGRATE_ALLOW_HOST);
  const pool = createPool(databaseUrl);
  try {
    const added = await seed(createDb(pool));
    console.log(`Seeded ${new URL(databaseUrl).host}. Added: ${added.join(', ') || 'nothing new'}`);
  } finally {
    await pool.end();
  }
}
