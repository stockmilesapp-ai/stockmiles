import { randomUUID } from 'node:crypto';
import { eq, like } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { createDb, createPool } from '../db/client.ts';
import { platformStaff } from '../db/schema/platformStaff.ts';
import { users } from '../db/schema/users.ts';
import { seed } from '../db/seed.ts';
import { platformStaffSeed } from '../db/seedData.ts';
import { linkPlatformStaff } from './platformStaff.ts';
import { saveGoogleUser } from './users.ts';

// Local Docker test database. Never a hosted database.
const pool = createPool(
  process.env.TEST_DATABASE_URL ??
    'postgres://stockmiles:stockmiles@localhost:5433/stockmiles_test',
);
const db = createDb(pool);

// Test files run in parallel on one database, so each one touches only its own rows.
const PREFIX = 'staff-test-';
const newEmail = () => `${PREFIX}${randomUUID()}@example.com`;
const admin = (email: string) => ({ email, name: 'StockMiles', role: 'platform_admin' as const });

async function login(email: string, googleSub = PREFIX + randomUUID()) {
  const user = await saveGoogleUser(db, {
    googleSub,
    email,
    fullName: 'Team',
    firstName: null,
    lastName: null,
    avatarUrl: null,
  });
  if (!user) throw new Error('suspended');
  return linkPlatformStaff(db, user);
}

async function findStaff(email: string) {
  return db.select().from(platformStaff).where(eq(platformStaff.email, email));
}

afterAll(async () => {
  await db.delete(platformStaff).where(like(platformStaff.email, `${PREFIX}%`));
  await db.delete(users).where(like(users.googleSub, `${PREFIX}%`));
  await pool.end();
});

describe('seed data', () => {
  it('has the platform admin, and only lowercase emails', () => {
    expect(platformStaffSeed).toContainEqual(admin('stockmiles.app@gmail.com'));
    for (const { email } of platformStaffSeed) expect(email).toBe(email.toLowerCase());
  });
});

describe('seed', () => {
  it('adds a person once, however often it runs', async () => {
    const email = newEmail();
    expect(await seed(db, [admin(email)])).toEqual([email]);
    expect(await seed(db, [admin(email)])).toEqual([]);
    expect(await findStaff(email)).toMatchObject([{ role: 'platform_admin', userId: null }]);
  });

  it('never undoes a login or a changed role', async () => {
    const email = newEmail();
    await seed(db, [admin(email)]);
    const user = await login(email);
    await db
      .update(platformStaff)
      .set({ role: 'platform_support' })
      .where(eq(platformStaff.email, email));
    await seed(db, [admin(email)]);
    expect(await findStaff(email)).toMatchObject([{ role: 'platform_support', userId: user.id }]);
  });
});

describe('linkPlatformStaff', () => {
  it('makes a seeded person active on the first login', async () => {
    const email = newEmail();
    await seed(db, [admin(email)]);
    const user = await login(email);
    expect(user.status).toBe('active');
    expect(await findStaff(email)).toMatchObject([{ userId: user.id }]);
  });

  it('works when the person had signed in before being seeded', async () => {
    const email = newEmail();
    const googleSub = PREFIX + randomUUID();
    expect((await login(email, googleSub)).status).toBe('pending');
    await seed(db, [admin(email)]);
    expect((await login(email, googleSub)).status).toBe('active');
  });

  it('leaves everyone else pending', async () => {
    expect((await login(newEmail())).status).toBe('pending');
  });

  it('does not hand the row to another account that takes the email later', async () => {
    const email = newEmail();
    await seed(db, [admin(email)]);
    const owner = await login(email);
    await db.update(users).set({ email: newEmail() }).where(eq(users.id, owner.id));
    expect((await login(email)).status).toBe('pending');
    expect(await findStaff(email)).toMatchObject([{ userId: owner.id }]);
  });

  it('never wakes up a suspended user', async () => {
    const email = newEmail();
    const user = await login(email);
    await db.update(users).set({ status: 'suspended' }).where(eq(users.id, user.id));
    await seed(db, [admin(email)]);
    expect((await linkPlatformStaff(db, user)).status).not.toBe('active');
    const [row] = await db.select().from(users).where(eq(users.id, user.id));
    expect(row?.status).toBe('suspended');
  });
});
