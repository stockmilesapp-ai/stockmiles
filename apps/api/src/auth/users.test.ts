import { randomUUID } from 'node:crypto';
import { eq, like } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { createDb, createPool } from '../db/client.ts';
import { users } from '../db/schema/users.ts';
import type { GoogleProfile } from './google.ts';
import { saveGoogleUser } from './users.ts';

// Local Docker test database. Never a hosted database.
const pool = createPool(
  process.env.TEST_DATABASE_URL ??
    'postgres://stockmiles:stockmiles@localhost:5433/stockmiles_test',
);
const db = createDb(pool);

// Test files run in parallel on one database, so each one touches only its own rows.
const PREFIX = 'users-test-';

function newProfile(): GoogleProfile {
  const googleSub = PREFIX + randomUUID();
  return {
    googleSub,
    email: `${googleSub}@example.com`,
    fullName: 'Shop Owner',
    firstName: 'Shop',
    lastName: null,
    avatarUrl: null,
  };
}

async function findUser(profile: GoogleProfile) {
  const rows = await db.select().from(users).where(eq(users.googleSub, profile.googleSub));
  expect(rows).toHaveLength(1);
  return rows[0];
}

function setStatus(profile: GoogleProfile, status: 'active' | 'suspended') {
  return db.update(users).set({ status }).where(eq(users.googleSub, profile.googleSub));
}

afterAll(async () => {
  await db.delete(users).where(like(users.googleSub, `${PREFIX}%`));
  await pool.end();
});

describe('saveGoogleUser', () => {
  it('creates a pending user with a UUIDv7 on the first login', async () => {
    const profile = newProfile();
    const user = await saveGoogleUser(db, profile);
    expect(user).toMatchObject({ ...profile, status: 'pending', lastLoginAt: expect.any(Date) });
    expect(user?.id[14]).toBe('7');
  });

  it('updates the Google details on a later login and keeps id and createdAt', async () => {
    const profile = newProfile();
    const first = await saveGoogleUser(db, profile);
    const changed = { ...profile, email: `new-${profile.email}`, fullName: 'New Name' };
    const second = await saveGoogleUser(db, changed);
    expect(second).toMatchObject({ ...changed, id: first?.id, createdAt: first?.createdAt });
    await findUser(profile);
  });

  it('keeps an active user active', async () => {
    const profile = newProfile();
    await saveGoogleUser(db, profile);
    await setStatus(profile, 'active');
    expect((await saveGoogleUser(db, profile))?.status).toBe('active');
  });

  it('returns null for a suspended user and leaves the row untouched', async () => {
    const profile = newProfile();
    await saveGoogleUser(db, profile);
    await setStatus(profile, 'suspended');
    const before = await findUser(profile);
    expect(await saveGoogleUser(db, { ...profile, fullName: 'Changed' })).toBeNull();
    expect(await findUser(profile)).toEqual(before);
  });

  it('creates one user when two logins arrive at the same moment', async () => {
    const profile = newProfile();
    const [a, b] = await Promise.all([saveGoogleUser(db, profile), saveGoogleUser(db, profile)]);
    expect(a?.id).toBe(b?.id);
    await findUser(profile);
  });
});
