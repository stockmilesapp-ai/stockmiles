import { randomUUID } from 'node:crypto';
import { meResponse } from '@stockmiles/shared';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../app.ts';
import { loadConfig } from '../config.ts';
import { createDb, createPool } from '../db/client.ts';
import { sessions } from '../db/schema/sessions.ts';
import { users } from '../db/schema/users.ts';
import { createSession, hashToken, renewSession, SESSION_COOKIE } from './sessions.ts';

// Local Docker test database. Never a hosted database.
const DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgres://stockmiles:stockmiles@localhost:5433/stockmiles_test';
const pool = createPool(DATABASE_URL);
const db = createDb(pool);
const app = buildApp(loadConfig({ NODE_ENV: 'test', DATABASE_URL }));

// Test files run in parallel on one database, so this one touches only its own user's rows.
const userId = randomUUID();

async function signIn(): Promise<string> {
  const { token } = await createSession(db, { userId, userAgent: null, ipAddress: null });
  return token;
}

function cookies(token?: string): Record<string, string> {
  return token ? { [SESSION_COOKIE]: token } : {};
}
const getMe = (token?: string) => app.inject({ url: '/api/me', cookies: cookies(token) });
const logout = (token?: string) =>
  app.inject({ method: 'POST', url: '/api/auth/logout', cookies: cookies(token) });

beforeAll(async () => {
  await db.insert(users).values({
    id: userId,
    googleSub: `me-test-${userId}`,
    email: `me-test-${userId}@example.com`,
    fullName: 'Shop Owner',
  });
});

beforeEach(async () => {
  await db.update(users).set({ status: 'pending' }).where(eq(users.id, userId));
});

afterAll(async () => {
  await db.delete(sessions).where(eq(sessions.userId, userId));
  await db.delete(users).where(eq(users.id, userId));
  await app.close();
  await pool.end();
});

describe('GET /api/me', () => {
  it('returns the signed-in user, never stored by the browser', async () => {
    const response = await getMe(await signIn());
    expect(response.statusCode).toBe(200);
    expect(meResponse.parse(response.json()).user.id).toBe(userId);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.body).not.toContain('googleSub');
  });

  it('answers 401 without a cookie or with an unknown token', async () => {
    expect((await getMe()).statusCode).toBe(401);
    expect((await getMe('unknown')).statusCode).toBe(401);
  });

  it('does not accept the hash from the database as a token', async () => {
    expect((await getMe(hashToken(await signIn()))).statusCode).toBe(401);
  });

  it('answers 401 after the session expires', async () => {
    const token = await signIn();
    await db
      .update(sessions)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(sessions.tokenHash, hashToken(token)));
    expect((await getMe(token)).statusCode).toBe(401);
  });

  it('stops at once when the user is suspended', async () => {
    const token = await signIn();
    expect((await getMe(token)).statusCode).toBe(200);
    await db.update(users).set({ status: 'suspended' }).where(eq(users.id, userId));
    expect((await getMe(token)).statusCode).toBe(401);
  });

  it('answers 503 when the database is not configured', async () => {
    const unconfigured = buildApp(loadConfig({ NODE_ENV: 'test' }));
    try {
      expect((await unconfigured.inject({ url: '/api/me' })).statusCode).toBe(503);
    } finally {
      await unconfigured.close();
    }
  });
});

describe('session renewal in GET /api/me', () => {
  const MINUTE = 60 * 1000;
  const DAY = 24 * 60 * MINUTE;

  async function findSession(token: string) {
    const [row] = await db
      .select()
      .from(sessions)
      .where(eq(sessions.tokenHash, hashToken(token)));
    if (!row) throw new Error('session not found');
    return row;
  }

  // A session last used some minutes ago, with one day left unless told otherwise.
  async function signInEarlier(minutesAgo: number, daysLeft = 1): Promise<string> {
    const token = await signIn();
    await db
      .update(sessions)
      .set({
        lastSeenAt: new Date(Date.now() - minutesAgo * MINUTE),
        expiresAt: new Date(Date.now() + daysLeft * DAY),
      })
      .where(eq(sessions.tokenHash, hashToken(token)));
    return token;
  }

  it('moves the expiry to 30 days from now, in the database and in the cookie', async () => {
    const token = await signInEarlier(6);
    const before = Date.now();
    const response = await getMe(token);
    const row = await findSession(token);
    expect(row.expiresAt.getTime()).toBeGreaterThanOrEqual(before + 30 * DAY);
    expect(row.lastSeenAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(response.cookies).toMatchObject([
      { name: SESSION_COOKIE, value: token, httpOnly: true, sameSite: 'Lax' },
    ]);
    // Cookie dates have whole seconds.
    const cookieExpiry = response.cookies[0]?.expires?.getTime() ?? 0;
    expect(Math.abs(cookieExpiry - row.expiresAt.getTime())).toBeLessThan(1000);
  });

  it('writes nothing when the session was used less than 5 minutes ago', async () => {
    const token = await signInEarlier(4);
    const before = await findSession(token);
    const response = await getMe(token);
    expect(response.statusCode).toBe(200);
    expect(response.cookies).toEqual([]);
    expect(await findSession(token)).toEqual(before);
  });

  it.each(['expired', 'logged out', 'suspended'])('never renews when %s', async (reason) => {
    const token = await signInEarlier(6, reason === 'expired' ? -1 : 1);
    if (reason === 'logged out') await logout(token);
    if (reason === 'suspended') {
      await db.update(users).set({ status: 'suspended' }).where(eq(users.id, userId));
    }
    const before = await findSession(token);
    const response = await getMe(token);
    expect(response.statusCode).toBe(401);
    expect(response.cookies).toEqual([]);
    expect(await findSession(token)).toEqual(before);
  });
});

describe('renewSession', () => {
  // findSessionUser already refuses these; a logout can still happen between the two queries.
  it('does not revive a session that was logged out a moment ago', async () => {
    const token = await signIn();
    await db
      .update(sessions)
      .set({ lastSeenAt: new Date(0), revokedAt: new Date() })
      .where(eq(sessions.tokenHash, hashToken(token)));
    expect(await renewSession(db, token)).toBeNull();
  });

  it('does not revive a session that just expired', async () => {
    const token = await signIn();
    await db
      .update(sessions)
      .set({ lastSeenAt: new Date(0), expiresAt: new Date(Date.now() - 1000) })
      .where(eq(sessions.tokenHash, hashToken(token)));
    expect(await renewSession(db, token)).toBeNull();
  });
});

describe('POST /api/auth/logout', () => {
  it('clears the cookie and stops the token, but keeps the row as history', async () => {
    const token = await signIn();
    const response = await logout(token);
    expect(response.statusCode).toBe(204);
    expect(response.cookies).toMatchObject([{ name: SESSION_COOKIE, value: '', path: '/' }]);
    expect((await getMe(token)).statusCode).toBe(401);
    const rows = await db
      .select()
      .from(sessions)
      .where(eq(sessions.tokenHash, hashToken(token)));
    expect(rows).toMatchObject([{ revokedAt: expect.any(Date) }]);
  });

  it('leaves other devices signed in', async () => {
    const [phone, counter] = [await signIn(), await signIn()];
    await logout(phone);
    expect((await getMe(counter)).statusCode).toBe(200);
  });

  it('is safe to repeat and to call when not signed in', async () => {
    const token = await signIn();
    await logout(token);
    expect((await logout(token)).statusCode).toBe(204);
    expect((await logout()).statusCode).toBe(204);
  });

  it('is not available by GET, so a link cannot sign anyone out', async () => {
    const token = await signIn();
    const response = await app.inject({ url: '/api/auth/logout', cookies: cookies(token) });
    expect(response.statusCode).toBe(404);
    expect((await getMe(token)).statusCode).toBe(200);
  });
});
