import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, createPool } from '../db/client.ts';
import { sessions } from '../db/schema/sessions.ts';
import { users } from '../db/schema/users.ts';
import { createSession, hashToken } from './sessions.ts';

// Local Docker test database. Never a hosted database.
const pool = createPool(
  process.env.TEST_DATABASE_URL ??
    'postgres://stockmiles:stockmiles@localhost:5433/stockmiles_test',
);
const db = createDb(pool);

// Test files run in parallel on one database, so this one touches only its own user's rows.
const userId = randomUUID();
const device = { userId, userAgent: 'Chrome on Android', ipAddress: '203.0.113.7' };

beforeAll(async () => {
  await db.insert(users).values({
    id: userId,
    googleSub: `sessions-test-${userId}`,
    email: `sessions-test-${userId}@example.com`,
    fullName: 'Shop Owner',
  });
});

afterAll(async () => {
  await db.delete(sessions).where(eq(sessions.userId, userId));
  await db.delete(users).where(eq(users.id, userId));
  await pool.end();
});

async function findByToken(token: string) {
  const [row] = await db
    .select()
    .from(sessions)
    .where(eq(sessions.tokenHash, hashToken(token)));
  return row;
}

describe('hashToken', () => {
  it('is SHA-256 in hex', () => {
    expect(hashToken('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});

describe('createSession', () => {
  it('saves the device and only the hash of the token', async () => {
    const { token } = await createSession(db, device);
    const row = await findByToken(token);
    expect(row).toMatchObject({ ...device, revokedAt: null });
    expect(JSON.stringify(row)).not.toContain(token);
  });

  it('returns a 32-byte token that is safe in a cookie', async () => {
    const { token } = await createSession(db, device);
    expect(Buffer.from(token, 'base64url')).toHaveLength(32);
    expect(token).toMatch(/^[\w-]+$/);
  });

  it('expires 30 days after sign-in, and saves the same date it returns', async () => {
    const thirtyDays = 30 * 24 * 60 * 60 * 1000;
    const before = Date.now();
    const { token, expiresAt } = await createSession(db, device);
    expect(expiresAt.getTime()).toBeGreaterThanOrEqual(before + thirtyDays);
    expect(expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + thirtyDays);
    expect((await findByToken(token))?.expiresAt).toEqual(expiresAt);
  });

  it('gives every sign-in its own token', async () => {
    const [a, b] = await Promise.all([createSession(db, device), createSession(db, device)]);
    expect(a.token).not.toBe(b.token);
  });

  it('refuses a user that does not exist', async () => {
    await expect(createSession(db, { ...device, userId: randomUUID() })).rejects.toThrow();
  });
});
